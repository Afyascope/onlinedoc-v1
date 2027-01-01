"use server";

import crypto from "node:crypto";
import { and, desc, eq, gt, inArray } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { deletePatientFile } from "@/lib/storage/patient-files";
import { db } from "@/db";
import {
  auditLogs,
  consultations,
  medicalHistoryAllergies,
  medicalHistoryConditions,
  medicalHistoryFamily,
  medicalHistoryFiles,
  medicalHistoryHospitalisations,
  medicalHistoryMedications,
  medicalHistorySurgeries,
  patientMedicalHistories,
  patientFileUploads,
  user,
} from "@/db/schema";
import { auth } from "@/lib/auth";
import { getClinicianStatus } from "@/lib/clinician-status";
import { hasCompletedPatientProfile } from "@/lib/patient-profile-server";
import { assertPatientConsent, getRequestConsentLocale } from "@/lib/consent/server";
import { getPatientMedicalHistoryCompletion } from "@/lib/patient-medical-history-server";
import {
  canClinicianAccessMedicalHistory,
  getMedicalHistoryMissingSections,
  isPatientMedicalHistoryComplete,
  MEDICAL_HISTORY_OPTIONAL_SECTIONS,
  validatePatientMedicalHistory,
  type PatientMedicalHistoryInput,
  type PatientMedicalHistoryRecord,
} from "@/lib/patient-medical-history";

const auditSections = [
  "conditions",
  "allergies",
  "medications",
  "surgeries",
  "hospitalisations",
  "familyHistory",
  "lifestyle",
  "reproductiveHealth",
  "additionalInformation",
];

async function requirePatient() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("Not authenticated");
  if (session.user.role !== "patient") throw new Error("Patient access required");
  if (!(await hasCompletedPatientProfile(session.user))) {
    throw new Error("Complete your patient profile before accessing medical history.");
  }
  await assertPatientConsent(session.user, await getRequestConsentLocale());
  return session.user;
}

async function auditAccess(actorId: string, patientId: string, purpose: string) {
  await db.insert(auditLogs).values({
    id: crypto.randomUUID(),
    userId: actorId,
    action: "patient_medical_history_accessed",
    target: "patient_medical_history",
    targetId: patientId,
    metadata: { purpose },
    createdAt: new Date(),
  });
}

async function loadMedicalHistory(patientId: string): Promise<PatientMedicalHistoryRecord | null> {
  const [history] = await db
    .select()
    .from(patientMedicalHistories)
    .where(eq(patientMedicalHistories.patientId, patientId))
    .limit(1);
  if (!history) return null;

  const [
    conditions,
    allergies,
    medications,
    surgeries,
    hospitalisations,
    familyHistory,
    documents,
  ] = await Promise.all([
    db.select().from(medicalHistoryConditions).where(eq(medicalHistoryConditions.patientId, patientId)).orderBy(desc(medicalHistoryConditions.createdAt)),
    db.select().from(medicalHistoryAllergies).where(eq(medicalHistoryAllergies.patientId, patientId)).orderBy(desc(medicalHistoryAllergies.createdAt)),
    db.select().from(medicalHistoryMedications).where(eq(medicalHistoryMedications.patientId, patientId)).orderBy(desc(medicalHistoryMedications.createdAt)),
    db.select().from(medicalHistorySurgeries).where(eq(medicalHistorySurgeries.patientId, patientId)).orderBy(desc(medicalHistorySurgeries.createdAt)),
    db.select().from(medicalHistoryHospitalisations).where(eq(medicalHistoryHospitalisations.patientId, patientId)).orderBy(desc(medicalHistoryHospitalisations.createdAt)),
    db.select().from(medicalHistoryFamily).where(eq(medicalHistoryFamily.patientId, patientId)).orderBy(desc(medicalHistoryFamily.createdAt)),
    db.select({
      id: medicalHistoryFiles.id,
      fileName: medicalHistoryFiles.fileName,
      fileType: medicalHistoryFiles.fileType,
      fileSize: medicalHistoryFiles.fileSize,
      createdAt: medicalHistoryFiles.createdAt,
    }).from(medicalHistoryFiles).where(eq(medicalHistoryFiles.patientId, patientId)).orderBy(desc(medicalHistoryFiles.createdAt)),
  ]);

  const input: PatientMedicalHistoryInput = {
    conditionsReview: history.conditionsReview as PatientMedicalHistoryInput["conditionsReview"],
    allergiesReview: history.allergiesReview as PatientMedicalHistoryInput["allergiesReview"],
    medicationsReview: history.medicationsReview as PatientMedicalHistoryInput["medicationsReview"],
    reviewedSections: history.reviewedSections as PatientMedicalHistoryInput["reviewedSections"],
    conditions: conditions.map(({ conditionName, diagnosedOn, diagnosedYear, status, details }) => ({
      conditionName,
      diagnosedOn: diagnosedOn ?? "",
      diagnosedYear,
      status: status as PatientMedicalHistoryInput["conditions"][number]["status"],
      details: details ?? "",
    })),
    allergies: allergies.map(({ category, allergen, reaction, severity }) => ({
      category: category as PatientMedicalHistoryInput["allergies"][number]["category"],
      allergen,
      reaction,
      severity: (severity ?? "") as PatientMedicalHistoryInput["allergies"][number]["severity"],
    })),
    medications: medications.map((item) => ({
      medicationName: item.medicationName,
      strength: item.strength ?? "",
      dose: item.dose ?? "",
      route: item.route ?? "",
      frequency: item.frequency ?? "",
      reason: item.reason ?? "",
      startDate: item.startDate ?? "",
      currentlyTaking: item.currentlyTaking,
      obtainedOutsideOnlineDoc: item.obtainedOutsideOnlineDoc,
    })),
    surgeries: surgeries.map((item) => ({
      procedure: item.procedure,
      procedureDate: item.procedureDate ?? "",
      approximateYear: item.approximateYear,
      facility: item.facility ?? "",
      details: item.details ?? "",
    })),
    hospitalisations: hospitalisations.map((item) => ({
      reason: item.reason,
      facility: item.facility ?? "",
      admissionDate: item.admissionDate ?? "",
      approximateYear: item.approximateYear,
      details: item.details ?? "",
    })),
    familyHistory: familyHistory.map(({ condition, relationship, details }) => ({
      condition,
      relationship,
      details: details ?? "",
    })),
    lifestyle: history.lifestyle,
    reproductiveHealth: history.reproductiveHealth,
    otherChronicConcerns: history.otherChronicConcerns ?? "",
    additionalInformation: history.additionalInformation ?? "",
  };
  const validated = validatePatientMedicalHistory(input);
  if (!validated.success) throw new Error("Saved medical history could not be read safely.");

  return {
    patientId,
    status: history.status === "completed" ? "completed" : "draft",
    lastUpdatedAt: history.lastUpdatedAt,
    createdAt: history.createdAt,
    updatedAt: history.updatedAt,
    revision: history.revision,
    documents,
    ...validated.data,
  };
}

export async function getMyMedicalHistory() {
  const patient = await requirePatient();
  const history = await loadMedicalHistory(patient.id);
  if (history) await auditAccess(patient.id, patient.id, "patient_view");
  return history;
}

export async function getMyMedicalHistoryStatus() {
  const patient = await requirePatient();
  const summary = await getPatientMedicalHistoryCompletion(patient.id);
  return {
    ...summary,
    unreviewedOptionalSections: MEDICAL_HISTORY_OPTIONAL_SECTIONS.filter((section) =>
          !(summary.reviewedSections as string[]).includes(section),
        )
  };
}

export async function saveMyMedicalHistory(
  input: unknown,
  requestedStatus: unknown,
  uploadedFileIds: unknown = [],
) {
  const patient = await requirePatient();
  if (requestedStatus !== "draft" && requestedStatus !== "completed") {
    return { success: false as const, error: "Choose whether to save a draft or complete your medical history." };
  }
  const validated = validatePatientMedicalHistory(input);
  if (!validated.success) return { success: false as const, error: validated.error };
  if (
    !Array.isArray(uploadedFileIds) ||
    uploadedFileIds.length > 5 ||
    uploadedFileIds.some((id) =>
      typeof id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id),
    ) ||
    new Set(uploadedFileIds).size !== uploadedFileIds.length
  ) {
    return { success: false as const, error: "Invalid supporting documents." };
  }
  if (requestedStatus === "completed" && !isPatientMedicalHistoryComplete(validated.data)) {
    return {
      success: false as const,
      error: "Answer the essential medical history questions before marking this record complete.",
      code: "MEDICAL_HISTORY_INCOMPLETE",
      missingSections: getMedicalHistoryMissingSections(validated.data),
    };
  }

  const now = new Date();
  const status = requestedStatus;
  const record = validated.data;
  const saved = await db.transaction(async (tx) => {
    await tx.select({ id: user.id })
      .from(user)
      .where(eq(user.id, patient.id))
      .for("update");
    const [existing] = await tx
      .select({ revision: patientMedicalHistories.revision })
      .from(patientMedicalHistories)
      .where(eq(patientMedicalHistories.patientId, patient.id))
      .for("update")
      .limit(1);
    const nextRevision = (existing?.revision ?? 0) + 1;
    const currentDocuments = await tx
      .select({
        id: medicalHistoryFiles.id,
        fileName: medicalHistoryFiles.fileName,
        fileType: medicalHistoryFiles.fileType,
        fileSize: medicalHistoryFiles.fileSize,
        createdAt: medicalHistoryFiles.createdAt,
      })
      .from(medicalHistoryFiles)
      .where(eq(medicalHistoryFiles.patientId, patient.id));
    if (currentDocuments.length + uploadedFileIds.length > 5) {
      throw new Error("A maximum of five supporting documents can be attached.");
    }
    await tx
      .insert(patientMedicalHistories)
      .values({
        patientId: patient.id,
        status,
        conditionsReview: record.conditionsReview,
        allergiesReview: record.allergiesReview,
        medicationsReview: record.medicationsReview,
        reviewedSections: record.reviewedSections,
        lifestyle: record.lifestyle,
        reproductiveHealth: record.reproductiveHealth,
        otherChronicConcerns: record.otherChronicConcerns || null,
        additionalInformation: record.additionalInformation || null,
        revision: nextRevision,
        createdAt: now,
        updatedAt: now,
        lastUpdatedAt: now,
      })
      .onConflictDoUpdate({
        target: patientMedicalHistories.patientId,
        set: {
          status,
          conditionsReview: record.conditionsReview,
          allergiesReview: record.allergiesReview,
          medicationsReview: record.medicationsReview,
          reviewedSections: record.reviewedSections,
          lifestyle: record.lifestyle,
          reproductiveHealth: record.reproductiveHealth,
          otherChronicConcerns: record.otherChronicConcerns || null,
          additionalInformation: record.additionalInformation || null,
          revision: nextRevision,
          updatedAt: now,
          lastUpdatedAt: now,
        },
      });

    for (const table of [
      medicalHistoryConditions,
      medicalHistoryAllergies,
      medicalHistoryMedications,
      medicalHistorySurgeries,
      medicalHistoryHospitalisations,
      medicalHistoryFamily,
    ]) {
      await tx.delete(table).where(eq(table.patientId, patient.id));
    }

    if (record.conditions.length) {
      await tx.insert(medicalHistoryConditions).values(record.conditions.map((item) => ({
        id: crypto.randomUUID(),
        patientId: patient.id,
        conditionName: item.conditionName,
        diagnosedOn: item.diagnosedOn || null,
        diagnosedYear: item.diagnosedYear,
        status: item.status,
        details: item.details || null,
        createdAt: now,
      })));
    }
    if (record.allergies.length) {
      await tx.insert(medicalHistoryAllergies).values(record.allergies.map((item) => ({
        id: crypto.randomUUID(),
        patientId: patient.id,
        category: item.category,
        allergen: item.allergen,
        reaction: item.reaction,
        severity: item.severity || null,
        createdAt: now,
      })));
    }
    if (record.medications.length) {
      await tx.insert(medicalHistoryMedications).values(record.medications.map((item) => ({
        id: crypto.randomUUID(),
        patientId: patient.id,
        medicationName: item.medicationName,
        strength: item.strength || null,
        dose: item.dose || null,
        route: item.route || null,
        frequency: item.frequency || null,
        reason: item.reason || null,
        startDate: item.startDate || null,
        currentlyTaking: item.currentlyTaking,
        obtainedOutsideOnlineDoc: item.obtainedOutsideOnlineDoc,
        createdAt: now,
      })));
    }
    if (record.surgeries.length) {
      await tx.insert(medicalHistorySurgeries).values(record.surgeries.map((item) => ({
        id: crypto.randomUUID(),
        patientId: patient.id,
        procedure: item.procedure,
        procedureDate: item.procedureDate || null,
        approximateYear: item.approximateYear,
        facility: item.facility || null,
        details: item.details || null,
        createdAt: now,
      })));
    }
    if (record.hospitalisations.length) {
      await tx.insert(medicalHistoryHospitalisations).values(record.hospitalisations.map((item) => ({
        id: crypto.randomUUID(),
        patientId: patient.id,
        reason: item.reason,
        facility: item.facility || null,
        admissionDate: item.admissionDate || null,
        approximateYear: item.approximateYear,
        details: item.details || null,
        createdAt: now,
      })));
    }
    if (record.familyHistory.length) {
      await tx.insert(medicalHistoryFamily).values(record.familyHistory.map((item) => ({
        id: crypto.randomUUID(),
        patientId: patient.id,
        condition: item.condition,
        relationship: item.relationship,
        details: item.details || null,
        createdAt: now,
      })));
    }
    if (uploadedFileIds.length > 0) {
      const pendingFiles = await tx
        .select()
        .from(patientFileUploads)
        .where(and(
          inArray(patientFileUploads.id, uploadedFileIds),
          eq(patientFileUploads.ownerId, patient.id),
          eq(patientFileUploads.status, "ready"),
          gt(patientFileUploads.expiresAt, now),
        ))
        .for("update");
      if (pendingFiles.length !== uploadedFileIds.length) {
        throw new Error("One or more supporting documents are unavailable. Upload them again.");
      }
      const attachedDocuments = pendingFiles.map((file) => ({
        id: crypto.randomUUID(),
        fileName: file.fileName,
        fileType: file.fileType,
        fileSize: file.fileSize,
        createdAt: now,
        patientId: patient.id,
        objectKey: file.objectKey,
      }));
      await tx.insert(medicalHistoryFiles).values(attachedDocuments);
      await tx.delete(patientFileUploads).where(and(
        inArray(patientFileUploads.id, uploadedFileIds),
        eq(patientFileUploads.ownerId, patient.id),
      ));
      currentDocuments.push(...attachedDocuments.map(({ id, fileName, fileType, fileSize, createdAt }) => ({
        id, fileName, fileType, fileSize, createdAt,
      })));
    }

    await tx.insert(auditLogs).values({
      id: crypto.randomUUID(),
      userId: patient.id,
      action: existing ? "patient_medical_history_updated" : "patient_medical_history_created",
      target: "patient_medical_history",
      targetId: patient.id,
      metadata: {
        status,
        revision: nextRevision,
        changedSections: uploadedFileIds.length
          ? [...auditSections, "supporting_documents"]
          : auditSections,
      },
      createdAt: now,
    });
    return {
      revision: nextRevision,
      documents: currentDocuments.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
    };
  });

  revalidatePath("/dashboard/patient");
  revalidatePath("/dashboard/patient/medical-history");
  return { success: true as const, status, revision: saved.revision, documents: saved.documents };
}

export async function getMedicalHistoryForConsultation(consultationId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  const clinicianId = session?.user?.id;
  if (!clinicianId || session.user.role !== "clinician" || getClinicianStatus(session.user) !== "APPROVED") {
    throw new Error("Approved clinician access required");
  }

  const [consultation] = await db
    .select({
      patientId: consultations.patientId,
      clinicianId: consultations.clinicianId,
    })
    .from(consultations)
    .where(and(
      eq(consultations.id, consultationId),
      eq(consultations.clinicianId, clinicianId),
    ))
    .limit(1);
  if (!canClinicianAccessMedicalHistory({
    authenticatedClinicianId: clinicianId,
    approved: true,
    assignedClinicianId: consultation?.clinicianId,
    consultationPatientId: consultation?.patientId,
    requestedPatientId: consultation?.patientId ?? "",
  }) || !consultation) {
    throw new Error("Consultation not found");
  }

  const history = await loadMedicalHistory(consultation.patientId);
  if (history) await auditAccess(clinicianId, consultation.patientId, "assigned_consultation");
  return history;
}

export async function removeMyMedicalHistoryDocument(fileId: string) {
  const patient = await requirePatient();
  if (
    typeof fileId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(fileId)
  ) {
    return { success: false as const, error: "Invalid document." };
  }

  const outcome = await db.transaction(async (tx) => {
    await tx.select({ id: user.id })
      .from(user)
      .where(eq(user.id, patient.id))
      .for("update");
    const [file] = await tx
      .select()
      .from(medicalHistoryFiles)
      .where(and(
        eq(medicalHistoryFiles.id, fileId),
        eq(medicalHistoryFiles.patientId, patient.id),
      ))
      .for("update")
      .limit(1);
    if (!file) return { success: false as const, error: "Document not found." };

    try {
      await deletePatientFile(file.objectKey);
    } catch {
      return { success: false as const, error: "Unable to remove the document securely. Please try again." };
    }
    await tx.delete(medicalHistoryFiles).where(eq(medicalHistoryFiles.id, file.id));

    const [history] = await tx
      .select({ revision: patientMedicalHistories.revision })
      .from(patientMedicalHistories)
      .where(eq(patientMedicalHistories.patientId, patient.id))
      .for("update")
      .limit(1);
    const now = new Date();
    if (history) {
      await tx.update(patientMedicalHistories)
        .set({
          revision: history.revision + 1,
          updatedAt: now,
          lastUpdatedAt: now,
        })
        .where(eq(patientMedicalHistories.patientId, patient.id));
    }
    await tx.insert(auditLogs).values({
      id: crypto.randomUUID(),
      userId: patient.id,
      action: "patient_medical_history_document_removed",
      target: "patient_medical_history",
      targetId: patient.id,
      metadata: { revision: history ? history.revision + 1 : null },
      createdAt: now,
    });
    return { success: true as const };
  });

  if (outcome.success) revalidatePath("/dashboard/patient/medical-history");
  return outcome;
}
