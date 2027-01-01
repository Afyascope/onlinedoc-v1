import { and, eq } from "drizzle-orm";
import crypto from "node:crypto";
import { headers } from "next/headers";
import { db } from "@/db";
import { auditLogs, consultations, medicalHistoryFiles } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getClinicianStatus } from "@/lib/clinician-status";
import { hasCompletedPatientProfile } from "@/lib/patient-profile-server";
import { assertPatientConsent, resolveConsentLocaleFromRequest } from "@/lib/consent/server";
import { canClinicianAccessMedicalHistory, canPatientAccessMedicalHistory } from "@/lib/patient-medical-history";
import { getPrivatePatientFile, isPatientFileObjectKey } from "@/lib/storage/patient-files";

function notFound() {
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
}

export async function GET(
  request: Request,
  { params }: { params: { fileId: string } },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return new Response("Unauthorized", { status: 401 });

  const role = session.user.role;
  if (role === "patient") {
    if (!(await hasCompletedPatientProfile(session.user))) {
      return new Response("Complete your patient profile to access files", { status: 403 });
    }
    try {
      await assertPatientConsent(session.user, resolveConsentLocaleFromRequest(request));
    } catch {
      return new Response("Patient consent is required", { status: 403 });
    }
  } else if (role !== "clinician" || getClinicianStatus(session.user) !== "APPROVED") {
    return notFound();
  }

  const [file] = await db
    .select()
    .from(medicalHistoryFiles)
    .where(eq(medicalHistoryFiles.id, params.fileId))
    .limit(1);
  if (!file) return notFound();

  if (role === "patient") {
    if (!canPatientAccessMedicalHistory(session.user.id, file.patientId)) return notFound();
  } else {
    const consultationId = new URL(request.url).searchParams.get("consultationId");
    if (!consultationId) return notFound();
    const [assignedConsultation] = await db
      .select({ patientId: consultations.patientId })
      .from(consultations)
      .where(and(
        eq(consultations.id, consultationId),
        eq(consultations.clinicianId, session.user.id),
        eq(consultations.patientId, file.patientId),
      ))
      .limit(1);
    if (!canClinicianAccessMedicalHistory({
      authenticatedClinicianId: session.user.id,
      approved: true,
      assignedClinicianId: session.user.id,
      consultationPatientId: assignedConsultation?.patientId,
      requestedPatientId: file.patientId,
    })) return notFound();
  }

  if (
    !isPatientFileObjectKey(file.objectKey) ||
    !["application/pdf", "image/jpeg", "image/png", "image/gif", "image/webp"].includes(file.fileType)
  ) {
    return notFound();
  }

  try {
    const object = await getPrivatePatientFile(file.objectKey);
    if (!object?.Body) return notFound();
    await db.insert(auditLogs).values({
      id: crypto.randomUUID(),
      userId: session.user.id,
      action: "patient_medical_history_document_accessed",
      target: "patient_medical_history",
      targetId: file.patientId,
      metadata: { purpose: role === "patient" ? "patient_document_view" : "assigned_consultation_document_view" },
      createdAt: new Date(),
    });
    const isImage = file.fileType.startsWith("image/");
    const extension = file.fileType === "application/pdf"
      ? "pdf"
      : file.fileType === "image/jpeg"
        ? "jpg"
        : file.fileType.slice("image/".length);
    return new Response(object.Body.transformToWebStream() as ReadableStream<Uint8Array>, {
      headers: {
        "Content-Type": file.fileType,
        "Content-Disposition": `${isImage ? "inline" : "attachment"}; filename="medical-history-document.${extension}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("File unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
