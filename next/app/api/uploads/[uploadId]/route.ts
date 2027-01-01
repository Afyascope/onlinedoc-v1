import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { patientFileUploads } from "@/db/schema";
import { requirePatientUploadAccess } from "@/lib/patient-files/authorize-patient";
import { completePatientUpload } from "@/lib/patient-files/direct-upload.mjs";
import {
  claimPendingPatientUpload,
  finalizePendingPatientUpload,
  releasePendingPatientUploadByStatus,
} from "@/lib/patient-files/reservations";
import {
  deletePatientFile,
  inspectPatientFile,
  patientFileObjectKey,
  patientFileStorageConfigured,
  putPatientFile,
  readPatientFileBytes,
} from "@/lib/storage/patient-files";

function privateResponseHeaders() {
  return { "Cache-Control": "no-store" };
}

export async function POST(
  request: Request,
  { params }: { params: { uploadId: string } },
) {
  const access = await requirePatientUploadAccess(request);
  if ("response" in access) return access.response;

  if (!patientFileStorageConfigured()) {
    return NextResponse.json(
      { error: "Secure file storage is unavailable" },
      { status: 503, headers: privateResponseHeaders() },
    );
  }

  try {
    const result = await completePatientUpload({
      id: params.uploadId,
      ownerId: access.user.id,
      createObjectKey: patientFileObjectKey,
      repository: {
        claim: (id, ownerId, now, verificationExpiry) =>
          claimPendingPatientUpload(db, id, ownerId, now, verificationExpiry),
        finalize: (id, ownerId, oldKey, newKey, now, expiresAt) =>
          finalizePendingPatientUpload(db, id, ownerId, oldKey, newKey, now, expiresAt),
        release: (id, ownerId, status) =>
          releasePendingPatientUploadByStatus(db, id, ownerId, status),
      },
      storage: {
        head: inspectPatientFile,
        read: readPatientFileBytes,
        put: putPatientFile,
        delete: deletePatientFile,
      },
      onCleanupFailure: () => console.error("Patient upload cleanup failed"),
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.reason === "invalid" ? "Uploaded file failed verification" : "Upload unavailable" },
        {
          status: result.reason === "invalid" ? 400 : 404,
          headers: privateResponseHeaders(),
        },
      );
    }

    return NextResponse.json(
      {
        uploadId: result.uploadId,
        fileName: result.fileName,
        fileType: result.fileType,
        fileSize: result.fileSize,
      },
      { headers: privateResponseHeaders() },
    );
  } catch {
    console.error("Patient file completion failed");
    return NextResponse.json(
      { error: "Upload could not be verified" },
      { status: 500, headers: privateResponseHeaders() },
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { uploadId: string } },
) {
  const access = await requirePatientUploadAccess(request);
  if ("response" in access) return access.response;

  const upload = await db.transaction(async (tx) => {
    const [pending] = await tx
      .select()
      .from(patientFileUploads)
      .where(
        and(
          eq(patientFileUploads.id, params.uploadId),
          eq(patientFileUploads.ownerId, access.user.id),
        ),
      )
      .limit(1)
      .for("update");
    if (!pending) return null;
    await tx
      .update(patientFileUploads)
      .set({ status: "deleting" })
      .where(
        and(
          eq(patientFileUploads.id, pending.id),
          eq(patientFileUploads.ownerId, access.user.id),
        ),
      );
    return pending;
  });
  if (!upload) return NextResponse.json({ error: "Upload not found" }, { status: 404 });

  try {
    await deletePatientFile(upload.objectKey);
    await db
      .delete(patientFileUploads)
      .where(
        and(
          eq(patientFileUploads.id, upload.id),
          eq(patientFileUploads.ownerId, access.user.id),
          eq(patientFileUploads.status, "deleting"),
        ),
      );
    return NextResponse.json({ success: true });
  } catch {
    console.error("Patient file removal failed");
    return NextResponse.json({ error: "File removal failed" }, { status: 500 });
  }
}
