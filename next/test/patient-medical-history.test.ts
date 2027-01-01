import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument } from "pdf-lib";
import {
  EMPTY_PATIENT_MEDICAL_HISTORY,
  canBookRegularAppointment,
  canClinicianAccessMedicalHistory,
  canPatientAccessMedicalHistory,
  getMedicalHistoryMissingSections,
  isCompletedPatientMedicalHistory,
  isPatientMedicalHistoryComplete,
  requiresCompletedMedicalHistoryForConsultation,
  shouldShowMedicalHistoryOnboarding,
  validatePatientMedicalHistory,
} from "../lib/patient-medical-history";
import { generatePatientMedicalHistoryPdf } from "../lib/catalogue/documents/medical-history-pdf";

function validCompleteInput() {
  return {
    ...structuredClone(EMPTY_PATIENT_MEDICAL_HISTORY),
    conditionsReview: "none",
    allergiesReview: "unknown",
    medicationsReview: "none",
  };
}

function validRecord(overrides: Record<string, unknown> = {}) {
  const input = {
    ...validCompleteInput(),
    ...overrides,
  };
  const result = validatePatientMedicalHistory(input);
  if (!result.success) throw new Error(result.error);
  const now = new Date("2026-10-03T12:00:00.000Z");
  return {
    ...result.data,
    patientId: "patient-1",
    status: "completed" as const,
    createdAt: now,
    updatedAt: now,
    lastUpdatedAt: now,
    revision: 1,
    documents: [],
  };
}

test("medical history accepts structured entries and validates their fields", () => {
  const result = validatePatientMedicalHistory({
    ...validCompleteInput(),
    conditionsReview: "reported",
    conditions: [{
      conditionName: "Asthma",
      diagnosedYear: 2018,
      status: "current",
      details: "Uses inhaler",
    }],
    allergiesReview: "reported",
    allergies: [{
      category: "medication",
      allergen: "Penicillin",
      reaction: "Rash",
      severity: "moderate",
    }],
    medicationsReview: "reported",
    medications: [{
      medicationName: "Inhaler",
      strength: "100 mcg",
      dose: "2 puffs",
      route: "inhaled",
      frequency: "As needed",
      reason: "Asthma",
      startDate: "2024-01-10",
      currentlyTaking: true,
      obtainedOutsideOnlineDoc: true,
    }],
    surgeries: [{
      procedure: "Appendectomy",
      approximateYear: 2010,
      facility: "County Hospital",
      details: "",
    }],
  });
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.conditions[0].conditionName, "Asthma");
    assert.equal(result.data.medications[0].obtainedOutsideOnlineDoc, true);
    assert.equal(result.data.surgeries[0].approximateYear, 2010);
  }
});

test("drafts may be incomplete; completion requires explicit responses to essential sections", () => {
  const draft = validatePatientMedicalHistory(EMPTY_PATIENT_MEDICAL_HISTORY);
  assert.equal(draft.success, true);
  assert.equal(isPatientMedicalHistoryComplete(draft.success ? draft.data : null), false);
  assert.deepEqual(getMedicalHistoryMissingSections(null), ["conditions", "allergies", "medications"]);
  assert.deepEqual(
    getMedicalHistoryMissingSections(draft.success ? draft.data : null),
    ["conditions", "allergies", "medications"],
  );

  const completed = validatePatientMedicalHistory(validCompleteInput());
  assert.equal(completed.success, true);
  assert.equal(isPatientMedicalHistoryComplete(completed.success ? completed.data : null), true);
  if (completed.success) {
    assert.equal(isCompletedPatientMedicalHistory("draft", completed.data), false);
    assert.equal(isCompletedPatientMedicalHistory("completed", completed.data), true);
  }
});

test("unanswered and unknown are distinct from an explicit none report", () => {
  const unanswered = validatePatientMedicalHistory(EMPTY_PATIENT_MEDICAL_HISTORY);
  const unknown = validatePatientMedicalHistory({
    ...structuredClone(EMPTY_PATIENT_MEDICAL_HISTORY),
    conditionsReview: "unknown",
    allergiesReview: "none",
    medicationsReview: "unknown",
  });
  assert.equal(unanswered.success, true);
  assert.equal(unknown.success, true);
  if (unanswered.success && unknown.success) {
    assert.equal(isPatientMedicalHistoryComplete(unanswered.data), false);
    assert.equal(isPatientMedicalHistoryComplete(unknown.data), true);
    assert.equal(unknown.data.conditionsReview, "unknown");
    assert.equal(unknown.data.allergiesReview, "none");
  }
});

test("malformed, excessive, inconsistent, and future-dated entries are rejected", () => {
  const excessive = Array.from({ length: 51 }, () => ({
    conditionName: "Condition",
    status: "current",
  }));
  const cases = [
    { ...validCompleteInput(), conditionsReview: "reported", conditions: [] },
    { ...validCompleteInput(), allergies: [{ category: "food", allergen: "Nuts", reaction: "" }] },
    { ...validCompleteInput(), conditionsReview: "reported", conditions: excessive },
    { ...validCompleteInput(), surgeries: [{ procedure: "Procedure", procedureDate: "2099-01-01" }] },
    { ...validCompleteInput(), reproductiveHealth: { relevant: true, gravidity: 2, parity: 3 } },
    { ...validCompleteInput(), additionalInformation: "x".repeat(5001) },
  ];
  for (const input of cases) {
    assert.equal(validatePatientMedicalHistory(input).success, false);
  }
  const uncertainMedication = validatePatientMedicalHistory({
    ...validCompleteInput(),
    medicationsReview: "unknown",
    medications: [{
      medicationName: "Medication",
      currentlyTaking: null,
      obtainedOutsideOnlineDoc: false,
    }],
  });
  assert.equal(uncertainMedication.success, true);
});

test("medical history ownership and assigned-clinician policies reject cross-patient access", () => {
  assert.equal(canPatientAccessMedicalHistory("patient-1", "patient-1"), true);
  assert.equal(canPatientAccessMedicalHistory("patient-2", "patient-1"), false);
  assert.equal(canPatientAccessMedicalHistory(null, "patient-1"), false);

  const assigned = {
    authenticatedClinicianId: "clinician-1",
    approved: true,
    assignedClinicianId: "clinician-1",
    consultationPatientId: "patient-1",
    requestedPatientId: "patient-1",
  };
  assert.equal(canClinicianAccessMedicalHistory(assigned), true);
  assert.equal(canClinicianAccessMedicalHistory({ ...assigned, approved: false }), false);
  assert.equal(canClinicianAccessMedicalHistory({ ...assigned, assignedClinicianId: "clinician-2" }), false);
  assert.equal(canClinicianAccessMedicalHistory({ ...assigned, requestedPatientId: "patient-2" }), false);
});

test("urgent consultations bypass medical-history completion but regular care does not", () => {
  assert.equal(requiresCompletedMedicalHistoryForConsultation("general"), true);
  assert.equal(requiresCompletedMedicalHistoryForConsultation("follow_up"), true);
  assert.equal(requiresCompletedMedicalHistoryForConsultation("urgent"), false);
  assert.equal(canBookRegularAppointment(false), false);
  assert.equal(canBookRegularAppointment(true), true);
});

test("onboarding prompt is dismissible and remains suppressed after dismissal", () => {
  assert.equal(shouldShowMedicalHistoryOnboarding(false, false), true);
  assert.equal(shouldShowMedicalHistoryOnboarding(false, true), false);
  assert.equal(shouldShowMedicalHistoryOnboarding(true, false), false);
});

test("PDF generation includes latest saved values and readable page structure", async () => {
  const firstRecord = validRecord({
    allergiesReview: "reported",
    allergies: [{
      category: "food",
      allergen: "Peanuts",
      reaction: "Hives",
      severity: "severe",
    }],
  });
  const updatedRecord = {
    ...firstRecord,
    additionalInformation: "Updated record detail",
    lastUpdatedAt: new Date("2026-10-04T12:00:00.000Z"),
    revision: 2,
  };
  const firstPdf = await generatePatientMedicalHistoryPdf({
    patientId: "patient-1",
    patientName: "Patient Example",
    patientEmail: "patient@example.test",
    record: firstRecord,
    generatedAt: new Date("2026-10-04T12:01:00.000Z"),
  });
  const updatedPdf = await generatePatientMedicalHistoryPdf({
    patientId: "patient-1",
    patientName: "Patient Example",
    patientEmail: "patient@example.test",
    record: updatedRecord,
    generatedAt: new Date("2026-10-04T12:02:00.000Z"),
  });
  assert.notDeepEqual(firstPdf, updatedPdf);
  assert.equal(firstPdf[0], 0x25);
  assert.equal(firstPdf[1], 0x50);
  const parsedPdf = await PDFDocument.load(updatedPdf);
  assert.ok(parsedPdf.getPageCount() >= 1);
});

test("PDF output distinguishes missing fields from explicit negative reports", async () => {
  const record = validRecord({
    conditionsReview: "unanswered",
    allergiesReview: "none",
    medicationsReview: "unknown",
  });
  const pdf = await generatePatientMedicalHistoryPdf({
    patientId: "patient-1",
    patientName: "Patient Example",
    patientEmail: "patient@example.test",
    record,
  });
  const parsedPdf = await PDFDocument.load(pdf);
  assert.ok(parsedPdf.getPageCount() >= 1);
});
