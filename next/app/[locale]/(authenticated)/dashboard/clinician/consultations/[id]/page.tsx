import { auth } from "@/lib/auth";
import { db } from "@/db";
import { consultations, consultationStatusHistory, consultationNotes, consultationFiles, user, prescriptions, patientProfiles } from "@/db/schema";
import { and, asc, eq, desc } from "drizzle-orm";
import { headers } from "next/headers";
import { ClinicianConsultationDetailClient } from "./client";
import { requireApprovedClinician } from "@/lib/clinician-access";
import { getConsultationClinicalSelections } from "@/lib/catalogue/service";
import { normalizeWhatsAppPhoneNumber } from "@/lib/whatsapp.mjs";
import { getMedicalHistoryForConsultation } from "@/lib/actions/medical-history";

export default async function ClinicianConsultationDetailPage({ params }: { params: { id: string } }) {
  await requireApprovedClinician();
  const session = await auth.api.getSession({ headers: await headers() });
  const userId = session?.user?.id;

  const consultationRows = userId
    ? await db.select().from(consultations).where(eq(consultations.id, params.id)).limit(1)
    : [];

  if (consultationRows.length === 0) {
    return <div className="p-8 text-center text-neutral-500">Consultation not found.</div>;
  }

  const c = consultationRows[0];

  // A consultation ID is not an authorization credential. Clinicians may only
  // view consultations explicitly assigned to their server-side identity.
  if (c.clinicianId !== userId) {
    return <div className="p-8 text-center text-neutral-500">Consultation not found.</div>;
  }
  const patientMedicalHistory = await getMedicalHistoryForConsultation(params.id);

  const statusHistory = await db
    .select()
    .from(consultationStatusHistory)
    .where(eq(consultationStatusHistory.consultationId, params.id))
    .orderBy(desc(consultationStatusHistory.createdAt));

  const notesRows = await db
    .select()
    .from(consultationNotes)
    .where(eq(consultationNotes.consultationId, params.id))
    .orderBy(desc(consultationNotes.createdAt));

  const files = await db
    .select({
      id: consultationFiles.id,
      fileName: consultationFiles.fileName,
      fileType: consultationFiles.fileType,
    })
    .from(consultationFiles)
    .where(eq(consultationFiles.consultationId, params.id))
    .orderBy(desc(consultationFiles.createdAt));

  const patient = await db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(user)
    .where(eq(user.id, c.patientId))
    .limit(1);
  const patientProfile = await db
    .select({ phoneNumber: patientProfiles.phoneNumber })
    .from(patientProfiles)
    .where(eq(patientProfiles.userId, c.patientId))
    .limit(1);
  const patientWhatsappAvailable = Boolean(normalizeWhatsAppPhoneNumber(patientProfile[0]?.phoneNumber));

  const canAssign = c.clinicianId === userId;
  const { diagnoses, requests } = await getConsultationClinicalSelections(params.id);
  const prescriptionItems = await db
    .select()
    .from(prescriptions)
    .where(and(eq(prescriptions.consultationId, params.id)))
    .orderBy(asc(prescriptions.sortOrder), desc(prescriptions.createdAt));

  return (
    <ClinicianConsultationDetailClient
      consultation={c}
      statusHistory={statusHistory}
      notes={notesRows}
      files={files}
      patient={patient[0] || null}
      patientWhatsappAvailable={patientWhatsappAvailable}
      patientMedicalHistory={patientMedicalHistory}
      userId={userId || ""}
      canAssign={canAssign}
      diagnoses={diagnoses}
      requests={requests}
      prescriptionItems={prescriptionItems}
    />
  );
}
