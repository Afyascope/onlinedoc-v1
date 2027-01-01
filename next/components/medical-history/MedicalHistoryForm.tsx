"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { FileUploader, type UploadedFile } from "@/components/upload/FileUploader";
import {
  EMPTY_PATIENT_MEDICAL_HISTORY,
  type MedicalHistoryAllergyInput,
  type MedicalHistoryConditionInput,
  type MedicalHistoryFamilyInput,
  type MedicalHistoryHospitalisationInput,
  type MedicalHistoryMedicationInput,
  type MedicalHistoryReview,
  type MedicalHistorySection,
  type MedicalHistorySurgeryInput,
  type PatientMedicalHistoryInput,
  type PatientMedicalHistoryRecord,
} from "@/lib/patient-medical-history";
import { removeMyMedicalHistoryDocument, saveMyMedicalHistory } from "@/lib/actions/medical-history";

const fieldClass =
  "mt-1 w-full rounded-xl border border-border bg-white px-3 py-2.5 text-sm text-primary focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20";

function TextField({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  maxLength,
  min,
  max,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "date" | "number";
  required?: boolean;
  maxLength?: number;
  min?: number;
  max?: number;
}) {
  return (
    <label className="block text-xs font-medium text-neutral-600">
      {label}
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        maxLength={maxLength}
        min={min}
        max={max}
        className={fieldClass}
      />
    </label>
  );
}

function TextArea({
  label,
  value,
  onChange,
  rows = 3,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  maxLength?: number;
}) {
  return (
    <label className="block text-xs font-medium text-neutral-600">
      {label}
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={rows}
        maxLength={maxLength}
        className={`${fieldClass} resize-y`}
      />
    </label>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="block text-xs font-medium text-neutral-600">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

function RepeatableSection<T extends object>({
  title,
  description,
  rows,
  onChange,
  createRow,
  children,
}: {
  title: string;
  description?: string;
  rows: T[];
  onChange: (rows: T[]) => void;
  createRow: () => T;
  children: (row: T, update: (patch: Partial<T>) => void) => React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-white p-4 sm:p-5">
      <h2 className="font-semibold text-primary">{title}</h2>
      {description && <p className="mt-1 text-sm text-neutral-500">{description}</p>}
      {rows.length === 0 && <p className="mt-3 text-sm text-neutral-500">No entries added.</p>}
      <div className="mt-3 space-y-4">
        {rows.map((row, index) => (
          <div key={index} className="rounded-xl border border-border bg-neutral-50 p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Entry {index + 1}</p>
              <button
                type="button"
                onClick={() => onChange(rows.filter((_, rowIndex) => rowIndex !== index))}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-red-700 hover:bg-red-50"
                aria-label={`Remove ${title.toLowerCase()} entry ${index + 1}`}
              >
                <IconTrash size={15} /> Remove
              </button>
            </div>
            {children(row, (patch) => onChange(rows.map((item, rowIndex) => rowIndex === index ? { ...item, ...patch } : item)))}
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={() => onChange([...rows, createRow()])}
        className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-primary hover:bg-neutral-50"
      >
        <IconPlus size={16} /> Add entry
      </button>
    </section>
  );
}

function reviewOptions(label: string) {
  const reportLabel = label.toLowerCase() === "current medications"
    ? "I have medication information to list"
    : `I have ${label.toLowerCase()} to list`;
  return [
    { value: "unanswered", label: "Not answered" },
    { value: "reported", label: reportLabel },
    { value: "none", label: `None that I know of` },
    { value: "unknown", label: "I'm not sure" },
  ];
}

function ReviewStatus({
  label,
  value,
  onChange,
}: {
  label: string;
  value: MedicalHistoryReview;
  onChange: (value: MedicalHistoryReview) => void;
}) {
  return (
    <SelectField
      label={`${label} — required to complete`}
      value={value}
      onChange={(value) => onChange(value as MedicalHistoryReview)}
      options={reviewOptions(label)}
    />
  );
}

function ReviewedCheckbox({
  section,
  label,
  reviewed,
  onChange,
}: {
  section: MedicalHistorySection;
  label: string;
  reviewed: MedicalHistorySection[];
  onChange: (sections: MedicalHistorySection[]) => void;
}) {
  const checked = reviewed.includes(section);
  return (
    <label className="mt-3 flex min-h-10 items-center gap-2 text-sm text-neutral-600">
      <input
        type="checkbox"
        checked={checked}
        aria-label={`I reviewed ${label}`}
        onChange={(event) => onChange(
          event.target.checked
            ? [...reviewed, section]
            : reviewed.filter((item) => item !== section),
        )}
        className="h-4 w-4 accent-brand"
      />
      I reviewed this section; it may be left blank if it does not apply
    </label>
  );
}

function recordToInput(record: PatientMedicalHistoryRecord): PatientMedicalHistoryInput {
  const {
    patientId: _patientId,
    status: _status,
    lastUpdatedAt: _lastUpdatedAt,
    createdAt: _createdAt,
    updatedAt: _updatedAt,
    revision: _revision,
    documents: _documents,
    ...input
  } = record;
  return input;
}

export function MedicalHistoryForm({ record }: { record: PatientMedicalHistoryRecord | null }) {
  const router = useRouter();
  const [form, setForm] = useState<PatientMedicalHistoryInput>(() => record ? recordToInput(record) : {
    ...EMPTY_PATIENT_MEDICAL_HISTORY,
    lifestyle: { ...EMPTY_PATIENT_MEDICAL_HISTORY.lifestyle },
    reproductiveHealth: { ...EMPTY_PATIENT_MEDICAL_HISTORY.reproductiveHealth },
  });
  const [recordStatus, setRecordStatus] = useState<"draft" | "completed" | null>(record?.status ?? null);
  const [recordUpdatedAt, setRecordUpdatedAt] = useState<Date | null>(record?.lastUpdatedAt ?? null);
  const [saving, setSaving] = useState<"draft" | "completed" | null>(null);
  const [documents, setDocuments] = useState(record?.documents ?? []);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [uploaderKey, setUploaderKey] = useState(0);
  const [removingDocumentId, setRemovingDocumentId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");

  const patch = <K extends keyof PatientMedicalHistoryInput>(key: K, value: PatientMedicalHistoryInput[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setSaved("");
  };
  const updateCoreEntries = <K extends "conditions" | "allergies" | "medications">(
    section: K,
    rows: PatientMedicalHistoryInput[K],
  ) => {
    setForm((current) => {
      if (section === "conditions") {
        const entries = rows as PatientMedicalHistoryInput["conditions"];
        return {
          ...current,
          conditions: entries,
          conditionsReview: entries.length > 0
            ? "reported"
            : current.conditionsReview === "reported" ? "unanswered" : current.conditionsReview,
        };
      }
      if (section === "allergies") {
        const entries = rows as PatientMedicalHistoryInput["allergies"];
        return {
          ...current,
          allergies: entries,
          allergiesReview: entries.length > 0
            ? "reported"
            : current.allergiesReview === "reported" ? "unanswered" : current.allergiesReview,
        };
      }
      const entries = rows as PatientMedicalHistoryInput["medications"];
      const hasCurrent = entries.some((item) => item.currentlyTaking !== false);
      return {
        ...current,
        medications: entries,
        medicationsReview: hasCurrent
          ? "reported"
          : current.medicationsReview === "reported" ? "unanswered" : current.medicationsReview,
      };
    });
    setSaved("");
  };
  const updateOptionalEntries = <
    K extends "surgeries" | "hospitalisations" | "familyHistory",
  >(section: K, rows: PatientMedicalHistoryInput[K]) => {
    setForm((current) => ({
      ...current,
      [section]: rows,
      reviewedSections: rows.length > 0 && !current.reviewedSections.includes(section)
        ? [...current.reviewedSections, section]
        : current.reviewedSections,
    }));
    setSaved("");
  };
  const setReview = (
    section: "conditions" | "allergies" | "medications",
    value: MedicalHistoryReview,
  ) => {
    if (value !== "reported") {
      const hasData = section === "conditions"
        ? form.conditions.length > 0
        : section === "allergies"
          ? form.allergies.length > 0
        : form.medications.some((item) => item.currentlyTaking !== false);
      if (hasData && !window.confirm("Changing this response will remove or mark the listed current information as previous. Continue?")) return;
    }
    if (section === "conditions") {
      const conditions = value === "reported"
        ? form.conditions.length ? form.conditions : [{ conditionName: "", diagnosedOn: "", diagnosedYear: null, status: "current" as const, details: "" }]
        : [];
      setForm((current) => ({ ...current, conditionsReview: value, conditions }));
    } else if (section === "allergies") {
      const allergies = value === "reported"
        ? form.allergies.length ? form.allergies : [{ category: "medication" as const, allergen: "", reaction: "", severity: "" as const }]
        : [];
      setForm((current) => ({ ...current, allergiesReview: value, allergies }));
    } else {
      const medications = value === "reported"
        ? form.medications.some((item) => item.currentlyTaking !== false)
          ? form.medications
          : [...form.medications, {
              medicationName: "",
              strength: "",
              dose: "",
              route: "",
              frequency: "",
              reason: "",
              startDate: "",
              currentlyTaking: true,
              obtainedOutsideOnlineDoc: false,
            }]
        : form.medications.map((item) => ({
            ...item,
            currentlyTaking: value === "none"
              ? false
              : value === "unknown" && item.currentlyTaking === false
                ? false
                : null,
          }));
      setForm((current) => ({ ...current, medicationsReview: value, medications }));
    }
    setSaved("");
  };

  const handleSave = async (status: "draft" | "completed") => {
    setSaving(status);
    setError("");
    setSaved("");
    try {
      const result = await saveMyMedicalHistory(form, status, uploadedFiles.map((file) => file.id));
      if (!result.success) {
        setError(result.error);
        return;
      }
      setDocuments(result.documents);
      setUploadedFiles([]);
      setUploaderKey((key) => key + 1);
      setRecordStatus(status);
      setRecordUpdatedAt(new Date());
      setSaved(status === "completed" ? "Medical history completed and saved." : "Draft saved.");
      router.refresh();
    } catch {
      setError("Unable to save medical history right now. Please try again.");
    } finally {
      setSaving(null);
    }
  };
  const handleRemoveDocument = async (documentId: string) => {
    if (!window.confirm("Remove this supporting document from your medical history?")) return;
    setRemovingDocumentId(documentId);
    setError("");
    try {
      const result = await removeMyMedicalHistoryDocument(documentId);
      if (!result.success) {
        setError(result.error);
        return;
      }
      setDocuments((current) => current.filter((document) => document.id !== documentId));
      setRecordUpdatedAt(new Date());
      setSaved("Supporting document removed.");
      router.refresh();
    } catch {
      setError("Unable to remove the document. Please try again.");
    } finally {
      setRemovingDocumentId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-brand/20 bg-brand/5 p-4 text-sm text-neutral-700">
        This is your longitudinal, patient-reported medical history. Update it when your health changes.
        It is separate from symptoms and notes for a particular consultation. Leaving an answer blank does
        not mean that you do not have the condition.
      </div>

      <section className="rounded-2xl border border-border bg-white p-4 sm:p-5">
        <h2 className="font-semibold text-primary">Essential information</h2>
        <p className="mt-1 text-sm text-neutral-500">
          To complete your history, answer whether you have conditions, allergies, and current medicines.
          You can list information, select none, or say you are unsure. Other sections are optional.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          <ReviewStatus label="Medical conditions" value={form.conditionsReview} onChange={(value) => setReview("conditions", value)} />
          <ReviewStatus label="Allergies" value={form.allergiesReview} onChange={(value) => setReview("allergies", value)} />
          <ReviewStatus label="Current medications" value={form.medicationsReview} onChange={(value) => setReview("medications", value)} />
        </div>
        {recordStatus && recordUpdatedAt && (
          <p className="mt-3 text-xs text-neutral-500">
            {recordStatus === "completed" ? "Completed" : "Draft"} · Last updated {recordUpdatedAt.toLocaleDateString()}
          </p>
        )}
      </section>

      <RepeatableSection<MedicalHistoryConditionInput>
        title="Medical conditions"
        description="Existing and previous medical conditions, including the year or date diagnosed where known."
        rows={form.conditions}
        onChange={(conditions) => updateCoreEntries("conditions", conditions)}
        createRow={() => ({ conditionName: "", diagnosedOn: "", diagnosedYear: null, status: "current", details: "" })}
      >
        {(item, update) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Condition" value={item.conditionName} onChange={(conditionName) => update({ conditionName })} required maxLength={160} />
            <SelectField label="Current status" value={item.status} onChange={(value) => update({ status: value as MedicalHistoryConditionInput["status"] })} options={[
              { value: "current", label: "Current" }, { value: "previous", label: "Previous" }, { value: "unknown", label: "Not sure" },
            ]} />
            <TextField label="Date diagnosed (optional)" type="date" value={item.diagnosedOn} onChange={(diagnosedOn) => update({ diagnosedOn, diagnosedYear: diagnosedOn ? null : item.diagnosedYear })} />
            <TextField label="Approximate year (optional)" type="number" min={1800} max={new Date().getFullYear()} value={item.diagnosedYear?.toString() ?? ""} onChange={(value) => update({ diagnosedYear: value ? Number(value) : null, diagnosedOn: value ? "" : item.diagnosedOn })} />
            <div className="sm:col-span-2"><TextArea label="Additional details" value={item.details} onChange={(details) => update({ details })} maxLength={2000} /></div>
          </div>
        )}
      </RepeatableSection>

      <RepeatableSection<MedicalHistoryAllergyInput>
        title="Allergies"
        description="Allergies and reactions are highlighted for your care team."
        rows={form.allergies}
        onChange={(allergies) => updateCoreEntries("allergies", allergies)}
        createRow={() => ({ category: "medication", allergen: "", reaction: "", severity: "" })}
      >
        {(item, update) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField label="Allergy type" value={item.category} onChange={(value) => update({ category: value as MedicalHistoryAllergyInput["category"] })} options={[
              { value: "medication", label: "Medication" }, { value: "food", label: "Food" },
              { value: "environmental", label: "Environmental" }, { value: "other", label: "Other" },
            ]} />
            <TextField label="Substance or allergen" value={item.allergen} onChange={(allergen) => update({ allergen })} required maxLength={160} />
            <TextField label="Reaction experienced" value={item.reaction} onChange={(reaction) => update({ reaction })} required maxLength={1000} />
            <SelectField label="Severity (if known)" value={item.severity} onChange={(value) => update({ severity: value as MedicalHistoryAllergyInput["severity"] })} options={[
              { value: "", label: "Not provided" }, { value: "mild", label: "Mild" },
              { value: "moderate", label: "Moderate" }, { value: "severe", label: "Severe" }, { value: "unknown", label: "Unknown" },
            ]} />
          </div>
        )}
      </RepeatableSection>

      <RepeatableSection<MedicalHistoryMedicationInput>
        title="Current and previous medications"
        description="Include medicines obtained through prescriptions outside OnlineDoc."
        rows={form.medications}
        onChange={(medications) => updateCoreEntries("medications", medications)}
        createRow={() => ({
          medicationName: "", strength: "", dose: "", route: "", frequency: "", reason: "",
          startDate: "", currentlyTaking: true, obtainedOutsideOnlineDoc: false,
        })}
      >
        {(item, update) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Medication name" value={item.medicationName} onChange={(medicationName) => update({ medicationName })} required maxLength={160} />
            <TextField label="Strength" value={item.strength} onChange={(strength) => update({ strength })} maxLength={100} />
            <TextField label="Dose" value={item.dose} onChange={(dose) => update({ dose })} maxLength={100} />
            <TextField label="Route" value={item.route} onChange={(route) => update({ route })} maxLength={100} />
            <TextField label="Frequency" value={item.frequency} onChange={(frequency) => update({ frequency })} maxLength={160} />
            <TextField label="Reason for use" value={item.reason} onChange={(reason) => update({ reason })} maxLength={500} />
            <TextField label="Start date (optional)" type="date" value={item.startDate} onChange={(startDate) => update({ startDate })} />
            <div className="flex flex-col justify-end gap-2 pb-1 text-sm text-neutral-700">
              <SelectField label="Currently taking?" value={item.currentlyTaking === null ? "" : String(item.currentlyTaking)} onChange={(value) => update({ currentlyTaking: value === "" ? null : value === "true" })} options={[
                { value: "", label: "Not sure / not answered" },
                { value: "true", label: "Yes, currently taking" },
                { value: "false", label: "No longer taking" },
              ]} />
              <label className="flex min-h-8 items-center gap-2">
                <input type="checkbox" checked={item.obtainedOutsideOnlineDoc} onChange={(event) => update({ obtainedOutsideOnlineDoc: event.target.checked })} className="h-4 w-4 accent-brand" />
                Prescribed outside OnlineDoc
              </label>
            </div>
          </div>
        )}
      </RepeatableSection>

      <RepeatableSection<MedicalHistorySurgeryInput>
        title="Surgical history"
        rows={form.surgeries}
        onChange={(surgeries) => updateOptionalEntries("surgeries", surgeries)}
        createRow={() => ({ procedure: "", procedureDate: "", approximateYear: null, facility: "", details: "" })}
      >
        {(item, update) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Procedure" value={item.procedure} onChange={(procedure) => update({ procedure })} required maxLength={200} />
            <TextField label="Facility (optional)" value={item.facility} onChange={(facility) => update({ facility })} maxLength={200} />
            <TextField label="Date (optional)" type="date" value={item.procedureDate} onChange={(procedureDate) => update({ procedureDate, approximateYear: procedureDate ? null : item.approximateYear })} />
            <TextField label="Approximate year (optional)" type="number" min={1800} max={new Date().getFullYear()} value={item.approximateYear?.toString() ?? ""} onChange={(value) => update({ approximateYear: value ? Number(value) : null, procedureDate: value ? "" : item.procedureDate })} />
            <div className="sm:col-span-2"><TextArea label="Additional details" value={item.details} onChange={(details) => update({ details })} maxLength={2000} /></div>
          </div>
        )}
      </RepeatableSection>
      <ReviewedCheckbox section="surgeries" label="Surgical history" reviewed={form.reviewedSections} onChange={(sections) => patch("reviewedSections", sections)} />

      <RepeatableSection<MedicalHistoryHospitalisationInput>
        title="Hospitalisation history"
        rows={form.hospitalisations}
        onChange={(hospitalisations) => updateOptionalEntries("hospitalisations", hospitalisations)}
        createRow={() => ({ reason: "", facility: "", admissionDate: "", approximateYear: null, details: "" })}
      >
        {(item, update) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Reason for admission" value={item.reason} onChange={(reason) => update({ reason })} required maxLength={200} />
            <TextField label="Facility (optional)" value={item.facility} onChange={(facility) => update({ facility })} maxLength={200} />
            <TextField label="Approximate date (optional)" type="date" value={item.admissionDate} onChange={(admissionDate) => update({ admissionDate, approximateYear: admissionDate ? null : item.approximateYear })} />
            <TextField label="Approximate year (optional)" type="number" min={1800} max={new Date().getFullYear()} value={item.approximateYear?.toString() ?? ""} onChange={(value) => update({ approximateYear: value ? Number(value) : null, admissionDate: value ? "" : item.admissionDate })} />
            <div className="sm:col-span-2"><TextArea label="Additional details" value={item.details} onChange={(details) => update({ details })} maxLength={2000} /></div>
          </div>
        )}
      </RepeatableSection>
      <ReviewedCheckbox section="hospitalisations" label="Hospitalisation history" reviewed={form.reviewedSections} onChange={(sections) => patch("reviewedSections", sections)} />

      <RepeatableSection<MedicalHistoryFamilyInput>
        title="Family history"
        description="Share relevant health conditions and how you are related to the family member."
        rows={form.familyHistory}
        onChange={(familyHistory) => updateOptionalEntries("familyHistory", familyHistory)}
        createRow={() => ({ condition: "", relationship: "", details: "" })}
      >
        {(item, update) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Relevant condition" value={item.condition} onChange={(condition) => update({ condition })} required maxLength={160} />
            <TextField label="Relationship" value={item.relationship} onChange={(relationship) => update({ relationship })} required maxLength={100} />
            <div className="sm:col-span-2"><TextArea label="Additional details" value={item.details} onChange={(details) => update({ details })} maxLength={1000} /></div>
          </div>
        )}
      </RepeatableSection>
      <ReviewedCheckbox section="familyHistory" label="Family history" reviewed={form.reviewedSections} onChange={(sections) => patch("reviewedSections", sections)} />

      <section className="rounded-2xl border border-border bg-white p-4 sm:p-5">
        <h2 className="font-semibold text-primary">Lifestyle</h2>
        <p className="mt-1 text-sm text-neutral-500">Optional. Share only information you consider relevant to your care.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <SelectField label="Smoking status" value={form.lifestyle.smokingStatus} onChange={(value) => patch("lifestyle", { ...form.lifestyle, smokingStatus: value as PatientMedicalHistoryInput["lifestyle"]["smokingStatus"] })} options={[
            { value: "", label: "Not provided" }, { value: "never", label: "Never" }, { value: "former", label: "Former" },
            { value: "current", label: "Current" }, { value: "unknown", label: "Unknown" },
          ]} />
          <SelectField label="Alcohol use" value={form.lifestyle.alcoholUse} onChange={(value) => patch("lifestyle", { ...form.lifestyle, alcoholUse: value as PatientMedicalHistoryInput["lifestyle"]["alcoholUse"] })} options={[
            { value: "", label: "Not provided" }, { value: "none", label: "None" }, { value: "occasional", label: "Occasional" },
            { value: "regular", label: "Regular" }, { value: "unknown", label: "Unknown" },
          ]} />
          <div className="sm:col-span-2">
            <TextArea label="Physical activity" value={form.lifestyle.physicalActivity} onChange={(physicalActivity) => patch("lifestyle", { ...form.lifestyle, physicalActivity })} maxLength={1000} />
          </div>
          <div className="sm:col-span-2">
            <TextArea label="Other relevant lifestyle information" value={form.lifestyle.other} onChange={(other) => patch("lifestyle", { ...form.lifestyle, other })} maxLength={2000} />
          </div>
        </div>
        <ReviewedCheckbox section="lifestyle" label="Lifestyle" reviewed={form.reviewedSections} onChange={(sections) => patch("reviewedSections", sections)} />
      </section>

      <section className="rounded-2xl border border-border bg-white p-4 sm:p-5">
        <h2 className="font-semibold text-primary">Reproductive health</h2>
        <p className="mt-1 text-sm text-neutral-500">
          Optional and only relevant if you choose to share. You may leave this section unanswered.
        </p>
        <div className="mt-4 max-w-md">
          <SelectField label="Would you like to provide reproductive health information?" value={form.reproductiveHealth.relevant === null ? "" : String(form.reproductiveHealth.relevant)} onChange={(value) => {
            const relevant = value === "" ? null : value === "true";
            const hasDetails = Boolean(
              form.reproductiveHealth.pregnancyStatus ||
              form.reproductiveHealth.gravidity !== null ||
              form.reproductiveHealth.parity !== null ||
              form.reproductiveHealth.menstrualHistory ||
              form.reproductiveHealth.details,
            );
            if (relevant !== true && hasDetails && !window.confirm("This will remove the reproductive health details you entered. Continue?")) return;
            patch("reproductiveHealth", {
              ...form.reproductiveHealth,
              relevant,
              ...(relevant !== true ? { pregnancyStatus: "", gravidity: null, parity: null, menstrualHistory: "", details: "" } : {}),
            });
          }} options={[
            { value: "", label: "Not answered" }, { value: "true", label: "Yes" }, { value: "false", label: "No, not relevant to me" },
          ]} />
        </div>
        {form.reproductiveHealth.relevant === true && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <SelectField label="Pregnancy status (optional)" value={form.reproductiveHealth.pregnancyStatus} onChange={(pregnancyStatus) => patch("reproductiveHealth", { ...form.reproductiveHealth, pregnancyStatus: pregnancyStatus as PatientMedicalHistoryInput["reproductiveHealth"]["pregnancyStatus"] })} options={[
              { value: "", label: "Not provided" }, { value: "pregnant", label: "Pregnant" },
              { value: "not_pregnant", label: "Not pregnant" }, { value: "unsure", label: "Unsure" }, { value: "not_applicable", label: "Not applicable" },
            ]} />
            <TextField label="Gravidity (optional)" type="number" min={0} max={30} value={form.reproductiveHealth.gravidity?.toString() ?? ""} onChange={(value) => patch("reproductiveHealth", { ...form.reproductiveHealth, gravidity: value ? Number(value) : null })} />
            <TextField label="Parity (optional)" type="number" min={0} max={30} value={form.reproductiveHealth.parity?.toString() ?? ""} onChange={(value) => patch("reproductiveHealth", { ...form.reproductiveHealth, parity: value ? Number(value) : null })} />
            <TextArea label="Relevant menstrual history (optional)" value={form.reproductiveHealth.menstrualHistory} onChange={(menstrualHistory) => patch("reproductiveHealth", { ...form.reproductiveHealth, menstrualHistory })} maxLength={1000} />
            <div className="sm:col-span-2"><TextArea label="Other reproductive health information (optional)" value={form.reproductiveHealth.details} onChange={(details) => patch("reproductiveHealth", { ...form.reproductiveHealth, details })} maxLength={3000} /></div>
          </div>
        )}
        <ReviewedCheckbox section="reproductiveHealth" label="Reproductive health" reviewed={form.reviewedSections} onChange={(sections) => patch("reviewedSections", sections)} />
      </section>

      <section className="rounded-2xl border border-border bg-white p-4 sm:p-5">
        <h2 className="font-semibold text-primary">Additional information</h2>
        <div className="mt-4 space-y-3">
          <TextArea label="Other chronic health concerns" value={form.otherChronicConcerns} onChange={(otherChronicConcerns) => patch("otherChronicConcerns", otherChronicConcerns)} maxLength={5000} />
          <TextArea label="Other relevant information" value={form.additionalInformation} onChange={(additionalInformation) => patch("additionalInformation", additionalInformation)} maxLength={5000} />
        </div>
        <ReviewedCheckbox section="additionalInformation" label="Additional information" reviewed={form.reviewedSections} onChange={(sections) => patch("reviewedSections", sections)} />
      </section>

      <section className="rounded-2xl border border-border bg-white p-4 sm:p-5">
        <h2 className="font-semibold text-primary">Supporting medical documents</h2>
        <p className="mt-1 text-sm text-neutral-500">
          Add up to five private PDF or image documents. Uploads are securely verified before being attached.
        </p>
        {documents.length > 0 && (
          <ul className="mt-3 space-y-2">
            {documents.map((document) => (
              <li key={document.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-neutral-50 px-3 py-2 text-sm">
                <span className="min-w-0 truncate text-neutral-700">{document.fileName}</span>
                <div className="flex items-center gap-3">
                  <a href={`/api/documents/medical-history/files/${encodeURIComponent(document.id)}`} className="shrink-0 font-medium text-brand hover:underline">
                    Open privately
                  </a>
                  <button type="button" disabled={removingDocumentId !== null} onClick={() => handleRemoveDocument(document.id)} className="min-h-9 rounded-lg px-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">
                    {removingDocumentId === document.id ? "Removing..." : "Remove"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {documents.length < 5 && (
          <div className="mt-3">
            <FileUploader
              key={uploaderKey}
              onFilesChange={setUploadedFiles}
              maxFiles={5 - documents.length}
            />
            {uploadedFiles.length > 0 && (
              <p className="mt-2 text-xs text-neutral-500">Save your history to attach these uploaded documents.</p>
            )}
          </div>
        )}
      </section>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {saved && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{saved}</p>}

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <button type="button" disabled={saving !== null} onClick={() => handleSave("draft")} className="min-h-11 rounded-xl border border-border px-5 py-2.5 text-sm font-semibold text-primary hover:bg-neutral-50 disabled:opacity-50">
          {saving === "draft" ? "Saving draft..." : "Save draft"}
        </button>
        <button type="button" disabled={saving !== null} onClick={() => handleSave("completed")} className="min-h-11 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
          {saving === "completed" ? "Saving..." : "Mark history complete"}
        </button>
      </div>
      <p className="text-xs text-neutral-500">
        Completion requires an explicit response for conditions, allergies, and current medications only.
        Optional sections do not block care or completion.
      </p>
    </div>
  );
}
