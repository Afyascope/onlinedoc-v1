import { eq } from "drizzle-orm";
import { db } from "@/db";
import { patientMedicalHistories } from "@/db/schema";
import {
  getMedicalHistoryMissingSections,
  isCompletedPatientMedicalHistory,
  isPatientMedicalHistoryComplete,
  MEDICAL_HISTORY_OPTIONAL_SECTIONS,
  type PatientMedicalHistoryInput,
} from "@/lib/patient-medical-history";

export async function getPatientMedicalHistoryCompletion(patientId: string) {
  const [history] = await db
    .select({
      status: patientMedicalHistories.status,
      lastUpdatedAt: patientMedicalHistories.lastUpdatedAt,
      conditionsReview: patientMedicalHistories.conditionsReview,
      allergiesReview: patientMedicalHistories.allergiesReview,
      medicationsReview: patientMedicalHistories.medicationsReview,
      reviewedSections: patientMedicalHistories.reviewedSections,
    })
    .from(patientMedicalHistories)
    .where(eq(patientMedicalHistories.patientId, patientId))
    .limit(1);

  const reviews = history
    ? {
        conditionsReview: history.conditionsReview as PatientMedicalHistoryInput["conditionsReview"],
        allergiesReview: history.allergiesReview as PatientMedicalHistoryInput["allergiesReview"],
        medicationsReview: history.medicationsReview as PatientMedicalHistoryInput["medicationsReview"],
      }
    : null;

  return {
    exists: Boolean(history),
    status: history?.status === "completed" ? "completed" as const : "draft" as const,
    essentialResponsesComplete: isPatientMedicalHistoryComplete(reviews),
    complete: isCompletedPatientMedicalHistory(history?.status, reviews),
    lastUpdatedAt: history?.lastUpdatedAt ?? null,
    missingSections: getMedicalHistoryMissingSections(reviews),
    reviewedSections: history?.reviewedSections ?? [],
    unreviewedOptionalSections: MEDICAL_HISTORY_OPTIONAL_SECTIONS.filter((section) =>
      !((history?.reviewedSections ?? []) as string[]).includes(section),
    ),
  };
}
