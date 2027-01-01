import { NextResponse } from "next/server";
import { db } from "@/db";
import { patientFileUploads } from "@/db/schema";
import { requirePatientUploadAccess } from "@/lib/patient-files/authorize-patient";
import { createPatientUploadIntent } from "@/lib/patient-files/direct-upload.mjs";
import {
  isPendingUploadLimitError,
  releasePendingPatientUploadByStatus,
} from "@/lib/patient-files/reservations";
import {
  patientFileObjectKey,
  patientFileStorageConfigured,
  presignPatientFileUpload,
} from "@/lib/storage/patient-files";

function isUploadIntent(
  value: unknown,
): value is { contentType: string; fileSize: number } {
  if (typeof value !== "object" || value === null) return false;
  const input = value as Record<string, unknown>;
  return typeof input.contentType === "string" && typeof input.fileSize === "number";
}

function privateResponseHeaders() {
  return { "Cache-Control": "no-store" };
}

export async function POST(request: Request) {
  const access = await requirePatientUploadAccess(request);
  if ("response" in access) return access.response;

  if (!patientFileStorageConfigured()) {
    return NextResponse.json(
      { error: "Secure file storage is unavailable" },
      { status: 503, headers: privateResponseHeaders() },
    );
  }

  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") {
    return NextResponse.json(
      { error: "Invalid upload request" },
      { status: 400, headers: privateResponseHeaders() },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid upload request" },
      { status: 400, headers: privateResponseHeaders() },
    );
  }
  if (!isUploadIntent(body)) {
    return NextResponse.json(
      { error: "Invalid upload request" },
      { status: 400, headers: privateResponseHeaders() },
    );
  }

  try {
    const upload = await createPatientUploadIntent({
      ownerId: access.user.id,
      contentType: body.contentType,
      fileSize: body.fileSize,
      createObjectKey: patientFileObjectKey,
      reserve: async (reservation) => {
        await db.insert(patientFileUploads).values(reservation);
      },
      release: (id, ownerId, status) =>
        releasePendingPatientUploadByStatus(db, id, ownerId, status),
      presign: presignPatientFileUpload,
      onCleanupFailure: () => console.error("Patient upload cleanup failed"),
    });

    if (!upload.ok) {
      return NextResponse.json(
        { error: "Use a valid JPG, PNG, GIF, WebP, or PDF file under 10MB" },
        { status: 400, headers: privateResponseHeaders() },
      );
    }

    return NextResponse.json(
      {
        uploadId: upload.uploadId,
        uploadUrl: upload.uploadUrl,
        fileName: upload.fileName,
        fileType: upload.fileType,
        fileSize: upload.fileSize,
      },
      { status: 201, headers: privateResponseHeaders() },
    );
  } catch (error) {
    if (isPendingUploadLimitError(error)) {
      return NextResponse.json(
        { error: "Remove an existing attachment before uploading another" },
        { status: 429, headers: privateResponseHeaders() },
      );
    }
    console.error("Patient file upload initialization failed");
    return NextResponse.json(
      { error: "Upload failed" },
      { status: 500, headers: privateResponseHeaders() },
    );
  }
}
