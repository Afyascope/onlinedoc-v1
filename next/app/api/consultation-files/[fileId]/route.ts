import { and, eq, gt } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { consultationFiles, consultations, patientFileUploads } from "@/db/schema";
import { headers } from "next/headers";
import { getClinicianStatus } from "@/lib/clinician-status";
import { hasCompletedPatientProfile } from "@/lib/patient-profile-server";
import { assertPatientConsent, resolveConsentLocaleFromRequest } from "@/lib/consent/server";
import { canAccessConsultationFile } from "@/lib/patient-files/policy.mjs";
import { getPrivatePatientFile } from "@/lib/storage/patient-files";
import { readFile } from "node:fs/promises";
import path from "node:path";

function notFound() {
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
}

function isMissingObject(error: unknown): boolean {
  return error instanceof Error && (error.name === "NoSuchKey" || error.name === "NotFound");
}

export async function GET(
  request: Request,
  { params }: { params: { fileId: string } },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return new Response("Unauthorized", { status: 401 });

  const isPatient = session.user.role === "patient";
  const isApprovedClinician =
    session.user.role === "clinician" && getClinicianStatus(session.user) === "APPROVED";
  if (!isPatient && !isApprovedClinician) return notFound();

  if (isPatient) {
    if (!(await hasCompletedPatientProfile(session.user))) {
      return new Response("Complete your patient profile to access files", { status: 403 });
    }
    try {
      await assertPatientConsent(session.user, resolveConsentLocaleFromRequest(request));
    } catch {
      return new Response("Patient consent is required", { status: 403 });
    }
  }

  const [file] = await db
    .select()
    .from(consultationFiles)
    .where(eq(consultationFiles.id, params.fileId))
    .limit(1);

  let objectKey: string | undefined;
  let fileType: string | undefined;
  let legacyUpload: { filename: string; mime: string } | null = null;
  if (file) {
    const [consultation] = await db
      .select({
        patientId: consultations.patientId,
        clinicianId: consultations.clinicianId,
      })
      .from(consultations)
      .where(eq(consultations.id, file.consultationId))
      .limit(1);
    if (
      !consultation ||
      file.uploadedBy !== consultation.patientId ||
      !canAccessConsultationFile(session, consultation)
    ) {
      return notFound();
    }
    objectKey = file.objectKey ?? undefined;
    fileType = file.fileType;
    if (!objectKey && typeof file.fileUrl === "string") {
      const match = /^\/uploads\/([A-Za-z0-9_-]+\.(?:jpg|jpeg|png|gif|webp|pdf))$/i.exec(file.fileUrl);
      if (match) {
        legacyUpload = {
          filename: match[1],
          mime: file.fileType,
        };
      }
    }
  } else if (isPatient) {
    const [upload] = await db
      .select()
      .from(patientFileUploads)
      .where(
        and(
          eq(patientFileUploads.id, params.fileId),
          eq(patientFileUploads.ownerId, session.user.id),
          eq(patientFileUploads.status, "ready"),
          gt(patientFileUploads.expiresAt, new Date()),
        ),
      )
      .limit(1);
    if (!upload) return notFound();
    objectKey = upload.objectKey;
    fileType = upload.fileType;
  } else {
    return notFound();
  }

  if (
    (!objectKey && !legacyUpload) ||
    !fileType ||
    !["application/pdf", "image/jpeg", "image/png", "image/gif", "image/webp"].includes(fileType)
  ) {
    return notFound();
  }

  if (legacyUpload) {
    try {
      const uploadPath = path.join(process.cwd(), "public", "uploads", legacyUpload.filename);
      const bytes = await readFile(uploadPath);
      const isImage = legacyUpload.mime.startsWith("image/");
      const extension = legacyUpload.mime === "application/pdf"
        ? "pdf"
        : legacyUpload.mime === "image/jpeg"
          ? "jpg"
          : legacyUpload.mime.slice("image/".length);
      return new Response(bytes, {
        headers: {
          "Content-Type": legacyUpload.mime,
          "Content-Disposition": `${isImage ? "inline" : "attachment"}; filename="patient-document.${extension}"`,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    } catch {
      return notFound();
    }
  }

  if (!objectKey) return notFound();

  try {
    const object = await getPrivatePatientFile(objectKey);
    if (!object?.Body) return notFound();
    const extension =
      fileType === "application/pdf"
        ? "pdf"
        : fileType === "image/jpeg"
          ? "jpg"
          : fileType.slice("image/".length);
    const isImage = fileType.startsWith("image/");
    return new Response(object.Body.transformToWebStream() as ReadableStream<Uint8Array>, {
      headers: {
        "Content-Type": fileType,
        "Content-Disposition": `${isImage ? "inline" : "attachment"}; filename="patient-document.${extension}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (isMissingObject(error)) return notFound();
    console.error("Patient file retrieval failed");
    return new Response("File unavailable", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
