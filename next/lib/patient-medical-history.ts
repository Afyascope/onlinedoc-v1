export const MEDICAL_HISTORY_REQUIRED_SECTIONS = [
  "conditions",
  "allergies",
  "medications",
] as const;

export const MEDICAL_HISTORY_OPTIONAL_SECTIONS = [
  "surgeries",
  "hospitalisations",
  "familyHistory",
  "lifestyle",
  "reproductiveHealth",
  "additionalInformation",
] as const;

export type MedicalHistorySection =
  | (typeof MEDICAL_HISTORY_REQUIRED_SECTIONS)[number]
  | (typeof MEDICAL_HISTORY_OPTIONAL_SECTIONS)[number];
export type MedicalHistoryReview = "unanswered" | "reported" | "none" | "unknown";

export interface MedicalHistoryConditionInput {
  conditionName: string;
  diagnosedOn: string;
  diagnosedYear: number | null;
  status: "current" | "previous" | "unknown";
  details: string;
}

export interface MedicalHistoryAllergyInput {
  category: "medication" | "food" | "environmental" | "other";
  allergen: string;
  reaction: string;
  severity: "" | "mild" | "moderate" | "severe" | "unknown";
}

export interface MedicalHistoryMedicationInput {
  medicationName: string;
  strength: string;
  dose: string;
  route: string;
  frequency: string;
  reason: string;
  startDate: string;
  currentlyTaking: boolean | null;
  obtainedOutsideOnlineDoc: boolean;
}

export interface MedicalHistorySurgeryInput {
  procedure: string;
  procedureDate: string;
  approximateYear: number | null;
  facility: string;
  details: string;
}

export interface MedicalHistoryHospitalisationInput {
  reason: string;
  facility: string;
  admissionDate: string;
  approximateYear: number | null;
  details: string;
}

export interface MedicalHistoryFamilyInput {
  condition: string;
  relationship: string;
  details: string;
}

export interface PatientMedicalHistoryInput {
  conditionsReview: MedicalHistoryReview;
  allergiesReview: MedicalHistoryReview;
  medicationsReview: MedicalHistoryReview;
  reviewedSections: MedicalHistorySection[];
  conditions: MedicalHistoryConditionInput[];
  allergies: MedicalHistoryAllergyInput[];
  medications: MedicalHistoryMedicationInput[];
  surgeries: MedicalHistorySurgeryInput[];
  hospitalisations: MedicalHistoryHospitalisationInput[];
  familyHistory: MedicalHistoryFamilyInput[];
  lifestyle: {
    smokingStatus: "" | "never" | "former" | "current" | "unknown";
    alcoholUse: "" | "none" | "occasional" | "regular" | "unknown";
    physicalActivity: string;
    other: string;
  };
  reproductiveHealth: {
    relevant: boolean | null;
    pregnancyStatus: "" | "pregnant" | "not_pregnant" | "unsure" | "not_applicable";
    gravidity: number | null;
    parity: number | null;
    menstrualHistory: string;
    details: string;
  };
  otherChronicConcerns: string;
  additionalInformation: string;
}

export interface PatientMedicalHistoryRecord extends PatientMedicalHistoryInput {
  patientId: string;
  status: "draft" | "completed";
  lastUpdatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
  revision: number;
  documents: {
    id: string;
    fileName: string;
    fileType: string;
    fileSize: number;
    createdAt: Date;
  }[];
}

const REVIEW_VALUES = ["unanswered", "reported", "none", "unknown"] as const;
const SECTION_VALUES: readonly string[] = [
  ...MEDICAL_HISTORY_REQUIRED_SECTIONS,
  ...MEDICAL_HISTORY_OPTIONAL_SECTIONS,
];

export const EMPTY_PATIENT_MEDICAL_HISTORY: PatientMedicalHistoryInput = {
  conditionsReview: "unanswered",
  allergiesReview: "unanswered",
  medicationsReview: "unanswered",
  reviewedSections: [],
  conditions: [],
  allergies: [],
  medications: [],
  surgeries: [],
  hospitalisations: [],
  familyHistory: [],
  lifestyle: {
    smokingStatus: "",
    alcoholUse: "",
    physicalActivity: "",
    other: "",
  },
  reproductiveHealth: {
    relevant: null,
    pregnancyStatus: "",
    gravidity: null,
    parity: null,
    menstrualHistory: "",
    details: "",
  },
  otherChronicConcerns: "",
  additionalInformation: "",
};

type ValidationResult =
  | { success: true; data: PatientMedicalHistoryInput }
  | { success: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(
  value: unknown,
  label: string,
  maxLength: number,
  required = false,
): string {
  if (value === undefined || value === null) value = "";
  if (typeof value !== "string") throw new Error(`Invalid ${label}`);
  const normalized = value.trim();
  if (required && !normalized) throw new Error(`${label} is required`);
  if (normalized.length > maxLength) throw new Error(`${label} is too long`);
  return normalized;
}

function choice<const T extends readonly string[]>(
  value: unknown,
  allowed: T,
  label: string,
): T[number] {
  if (typeof value !== "string" || !allowed.includes(value)) {
    throw new Error(`Invalid ${label}`);
  }
  return value;
}

function date(value: unknown, label: string): string {
  const normalized = text(value, label, 10);
  if (!normalized) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) throw new Error(`Invalid ${label}`);
  const [year, month, day] = normalized.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day ||
    parsed.getTime() > Date.now()
  ) {
    throw new Error(`Invalid ${label}`);
  }
  return normalized;
}

function year(value: unknown, label: string): number | null {
  if (value === undefined || value === null || value === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  const currentYear = new Date().getFullYear();
  if (!Number.isInteger(number) || number < 1800 || number > currentYear) {
    throw new Error(`Invalid ${label}`);
  }
  return number;
}

function optionalNumber(value: unknown, label: string): number | null {
  if (value === undefined || value === null || value === "") return null;
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 30) {
    throw new Error(`Invalid ${label}`);
  }
  return number;
}

function collection<T>(
  value: unknown,
  label: string,
  parse: (entry: unknown, index: number) => T,
): T[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 50) {
    throw new Error(`Invalid ${label}`);
  }
  return value.map(parse);
}

function parseCondition(entry: unknown, index: number): MedicalHistoryConditionInput {
  if (!isRecord(entry)) throw new Error("Invalid condition");
  const diagnosedOn = date(entry.diagnosedOn, `condition ${index + 1} date`);
  const diagnosedYear = year(entry.diagnosedYear, `condition ${index + 1} year`);
  if (diagnosedOn && diagnosedYear !== null) {
    throw new Error("Use either a diagnosis date or an approximate year");
  }
  return {
    conditionName: text(entry.conditionName, "condition name", 160, true),
    diagnosedOn,
    diagnosedYear,
    status: choice(entry.status, ["current", "previous", "unknown"] as const, "condition status"),
    details: text(entry.details, "condition details", 2000),
  };
}

function parseAllergy(entry: unknown): MedicalHistoryAllergyInput {
  if (!isRecord(entry)) throw new Error("Invalid allergy");
  return {
    category: choice(entry.category, ["medication", "food", "environmental", "other"] as const, "allergy type"),
    allergen: text(entry.allergen, "allergen", 160, true),
    reaction: text(entry.reaction, "allergy reaction", 1000, true),
    severity: choice(entry.severity ?? "", ["", "mild", "moderate", "severe", "unknown"] as const, "allergy severity"),
  };
}

function parseMedication(entry: unknown, index: number): MedicalHistoryMedicationInput {
  if (!isRecord(entry)) throw new Error("Invalid medication");
  if (
    (typeof entry.currentlyTaking !== "boolean" && entry.currentlyTaking !== null) ||
    typeof entry.obtainedOutsideOnlineDoc !== "boolean"
  ) {
    throw new Error(`Invalid medication ${index + 1}`);
  }
  return {
    medicationName: text(entry.medicationName, "medication name", 160, true),
    strength: text(entry.strength, "medication strength", 100),
    dose: text(entry.dose, "medication dose", 100),
    route: text(entry.route, "medication route", 100),
    frequency: text(entry.frequency, "medication frequency", 160),
    reason: text(entry.reason, "medication reason", 500),
    startDate: date(entry.startDate, "medication start date"),
    currentlyTaking: entry.currentlyTaking,
    obtainedOutsideOnlineDoc: entry.obtainedOutsideOnlineDoc,
  };
}

function parseSurgery(entry: unknown): MedicalHistorySurgeryInput {
  if (!isRecord(entry)) throw new Error("Invalid surgery");
  const procedureDate = date(entry.procedureDate, "procedure date");
  const approximateYear = year(entry.approximateYear, "procedure year");
  if (procedureDate && approximateYear !== null) {
    throw new Error("Use either a procedure date or an approximate year");
  }
  return {
    procedure: text(entry.procedure, "procedure", 200, true),
    procedureDate,
    approximateYear,
    facility: text(entry.facility, "facility", 200),
    details: text(entry.details, "surgery details", 2000),
  };
}

function parseHospitalisation(entry: unknown): MedicalHistoryHospitalisationInput {
  if (!isRecord(entry)) throw new Error("Invalid hospitalisation");
  const admissionDate = date(entry.admissionDate, "admission date");
  const approximateYear = year(entry.approximateYear, "hospitalisation year");
  if (admissionDate && approximateYear !== null) {
    throw new Error("Use either an admission date or an approximate year");
  }
  return {
    reason: text(entry.reason, "admission reason", 200, true),
    facility: text(entry.facility, "facility", 200),
    admissionDate,
    approximateYear,
    details: text(entry.details, "hospitalisation details", 2000),
  };
}

function parseFamilyHistory(entry: unknown): MedicalHistoryFamilyInput {
  if (!isRecord(entry)) throw new Error("Invalid family history");
  return {
    condition: text(entry.condition, "family condition", 160, true),
    relationship: text(entry.relationship, "family relationship", 100, true),
    details: text(entry.details, "family history details", 1000),
  };
}

function reviewStatus(value: unknown, label: string): MedicalHistoryReview {
  return choice(value ?? "unanswered", REVIEW_VALUES, label);
}

function validateReviewConsistency(
  status: MedicalHistoryReview,
  count: number,
  label: string,
) {
  if ((status === "reported" && count === 0) || (status !== "reported" && count > 0)) {
    throw new Error(`Review the ${label} entries`);
  }
}

function validateMedicationReviewConsistency(status: MedicalHistoryReview, count: number) {
  if ((status === "reported" && count === 0) || (status === "none" && count > 0)) {
    throw new Error("Review the current medication entries");
  }
}

export function validatePatientMedicalHistory(input: unknown): ValidationResult {
  try {
    if (!isRecord(input)) throw new Error("Invalid medical history");
    const conditions = collection(input.conditions, "conditions", parseCondition);
    const allergies = collection(input.allergies, "allergies", parseAllergy);
    const medications = collection(input.medications, "medications", parseMedication);
    const surgeries = collection(input.surgeries, "surgeries", parseSurgery);
    const hospitalisations = collection(input.hospitalisations, "hospitalisations", parseHospitalisation);
    const familyHistory = collection(input.familyHistory, "family history", parseFamilyHistory);
    const conditionsReview = reviewStatus(input.conditionsReview, "conditions review");
    const allergiesReview = reviewStatus(input.allergiesReview, "allergies review");
    const medicationsReview = reviewStatus(input.medicationsReview, "medications review");
    validateReviewConsistency(conditionsReview, conditions.length, "condition");
    validateReviewConsistency(allergiesReview, allergies.length, "allergy");
    validateMedicationReviewConsistency(
      medicationsReview,
      medications.filter((item) => item.currentlyTaking !== false).length,
    );

    const reviewedSectionsValue = input.reviewedSections ?? [];
    if (
      !Array.isArray(reviewedSectionsValue) ||
      reviewedSectionsValue.some((item) => typeof item !== "string" || !SECTION_VALUES.includes(item)) ||
      new Set(reviewedSectionsValue).size !== reviewedSectionsValue.length
    ) {
      throw new Error("Invalid reviewed sections");
    }

    const lifestyleValue = input.lifestyle ?? {};
    if (!isRecord(lifestyleValue)) throw new Error("Invalid lifestyle information");
    const reproductiveValue = input.reproductiveHealth ?? {};
    if (!isRecord(reproductiveValue)) throw new Error("Invalid reproductive health information");
    const relevant = reproductiveValue.relevant;
    if (relevant !== undefined && relevant !== null && typeof relevant !== "boolean") {
      throw new Error("Invalid reproductive health relevance");
    }
    const pregnancyStatus = choice(
      reproductiveValue.pregnancyStatus ?? "",
      ["", "pregnant", "not_pregnant", "unsure", "not_applicable"] as const,
      "pregnancy status",
    );
    const gravidity = optionalNumber(reproductiveValue.gravidity, "gravidity");
    const parity = optionalNumber(reproductiveValue.parity, "parity");
    if (gravidity !== null && parity !== null && parity > gravidity) {
      throw new Error("Parity cannot exceed gravidity");
    }
    const menstrualHistory = text(reproductiveValue.menstrualHistory, "menstrual history", 1000);
    const reproductiveDetails = text(reproductiveValue.details, "reproductive health details", 3000);
    if (
      relevant !== true &&
      (pregnancyStatus || gravidity !== null || parity !== null || menstrualHistory || reproductiveDetails)
    ) {
      throw new Error("Choose whether reproductive health information is relevant before entering details");
    }
    const reproductiveHealth = relevant !== true
      ? {
          relevant: relevant ?? null,
          pregnancyStatus: "" as const,
          gravidity: null,
          parity: null,
          menstrualHistory: "",
          details: "",
        }
      : {
          relevant: relevant ?? null,
          pregnancyStatus,
          gravidity,
          parity,
          menstrualHistory,
          details: reproductiveDetails,
        };

    return {
      success: true,
      data: {
        conditionsReview,
        allergiesReview,
        medicationsReview,
        reviewedSections: reviewedSectionsValue as MedicalHistorySection[],
        conditions,
        allergies,
        medications,
        surgeries,
        hospitalisations,
        familyHistory,
        lifestyle: {
          smokingStatus: choice(lifestyleValue.smokingStatus ?? "", ["", "never", "former", "current", "unknown"] as const, "smoking status"),
          alcoholUse: choice(lifestyleValue.alcoholUse ?? "", ["", "none", "occasional", "regular", "unknown"] as const, "alcohol use"),
          physicalActivity: text(lifestyleValue.physicalActivity, "physical activity", 1000),
          other: text(lifestyleValue.other, "lifestyle information", 2000),
        },
        reproductiveHealth,
        otherChronicConcerns: text(input.otherChronicConcerns, "other chronic concerns", 5000),
        additionalInformation: text(input.additionalInformation, "additional information", 5000),
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Invalid medical history",
    };
  }
}

export function getMedicalHistoryMissingSections(
  input: Pick<PatientMedicalHistoryInput, "conditionsReview" | "allergiesReview" | "medicationsReview"> | null,
): MedicalHistorySection[] {
  if (!input) return [...MEDICAL_HISTORY_REQUIRED_SECTIONS];
  return MEDICAL_HISTORY_REQUIRED_SECTIONS.filter((section) => {
    const review = input[`${section}Review` as keyof typeof input];
    return review === "unanswered";
  });
}

export function isPatientMedicalHistoryComplete(
  input: Pick<PatientMedicalHistoryInput, "conditionsReview" | "allergiesReview" | "medicationsReview"> | null,
): boolean {
  return getMedicalHistoryMissingSections(input).length === 0;
}

export function isCompletedPatientMedicalHistory(
  status: string | null | undefined,
  input: Pick<PatientMedicalHistoryInput, "conditionsReview" | "allergiesReview" | "medicationsReview"> | null,
): boolean {
  return status === "completed" && isPatientMedicalHistoryComplete(input);
}

export function requiresCompletedMedicalHistoryForConsultation(consultationType: string) {
  return consultationType !== "urgent";
}

export function canBookRegularAppointment(historyComplete: boolean) {
  return historyComplete;
}

export function shouldShowMedicalHistoryOnboarding(complete: boolean, dismissed: boolean) {
  return !complete && !dismissed;
}

export function canPatientAccessMedicalHistory(
  authenticatedPatientId: string | null | undefined,
  ownerId: string,
): boolean {
  return Boolean(authenticatedPatientId && authenticatedPatientId === ownerId);
}

export function canClinicianAccessMedicalHistory(
  input: {
    authenticatedClinicianId: string | null | undefined;
    approved: boolean;
    assignedClinicianId: string | null | undefined;
    consultationPatientId: string | null | undefined;
    requestedPatientId: string;
  },
): boolean {
  return Boolean(
    input.authenticatedClinicianId &&
    input.approved &&
    input.authenticatedClinicianId === input.assignedClinicianId &&
    input.consultationPatientId === input.requestedPatientId
  );
}
