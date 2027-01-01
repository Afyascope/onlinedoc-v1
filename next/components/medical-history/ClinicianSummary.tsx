import {
  getMedicalHistoryMissingSections,
  MEDICAL_HISTORY_OPTIONAL_SECTIONS,
  type MedicalHistorySection,
  type PatientMedicalHistoryRecord,
} from "@/lib/patient-medical-history";

const sectionLabels: Record<string, string> = {
  conditions: "Medical conditions",
  allergies: "Allergies",
  medications: "Current medications",
  surgeries: "Surgical history",
  hospitalisations: "Hospitalisations",
  familyHistory: "Family history",
  lifestyle: "Lifestyle",
  reproductiveHealth: "Reproductive health",
  additionalInformation: "Additional information",
};

function statusText(value: string) {
  if (value === "none") return "Patient reports none";
  if (value === "unknown") return "Patient is unsure";
  if (value === "unanswered") return "Not answered; this is not a negative finding";
  return "";
}

function dateText(value: string | null | undefined, year?: number | null) {
  return value || (year ? `About ${year}` : "Date not provided");
}

function optionalSectionText(record: PatientMedicalHistoryRecord, section: MedicalHistorySection, hasEntries: boolean) {
  if (hasEntries) return null;
  return record.reviewedSections.includes(section)
    ? "Reviewed; no entry provided. This is not a negative finding."
    : "Not reviewed; absence of an entry is not a negative finding.";
}

function DataLine({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return <p className="text-sm text-neutral-700"><span className="font-medium text-neutral-800">{label}:</span> {value}</p>;
}

export function ClinicianMedicalHistorySummary({
  record,
  consultationId,
}: {
  record: PatientMedicalHistoryRecord | null;
  consultationId: string;
}) {
  const missingSections = getMedicalHistoryMissingSections(record);
  const currentMedications = record?.medications.filter((item) => item.currentlyTaking !== false) ?? [];
  const currentConditions = record?.conditions.filter((item) => item.status !== "previous") ?? [];
  const unreviewedOptionalSections = record
    ? MEDICAL_HISTORY_OPTIONAL_SECTIONS.filter((section) =>
        section !== "reproductiveHealth" && !record.reviewedSections.includes(section),
      )
    : [];

  return (
    <section className="rounded-2xl border border-border bg-white p-4 sm:p-5" aria-labelledby="patient-medical-history-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="patient-medical-history-title" className="font-semibold text-primary">Longitudinal Medical History</h2>
          <p className="mt-1 text-xs font-medium text-neutral-500">
            Patient-reported · not independently verified by a clinician
          </p>
        </div>
        {record && (
          <p className="text-xs text-neutral-500">
            Updated {new Date(record.lastUpdatedAt).toLocaleDateString()}
          </p>
        )}
      </div>

      {!record ? (
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          No longitudinal history has been recorded. Missing entries must not be interpreted as negative findings.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-red-200 bg-red-50 p-3">
            <h3 className="text-sm font-semibold text-red-900">Allergies</h3>
            {record.allergies.length > 0 ? (
              <ul className="mt-2 space-y-2">
                {record.allergies.map((allergy, index) => (
                  <li key={`${allergy.allergen}-${index}`} className="text-sm text-red-900">
                    <span className="font-semibold">{allergy.allergen}</span> ({allergy.category}) — reaction: {allergy.reaction}
                    {allergy.severity && ` · severity: ${allergy.severity}`}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-red-900">{statusText(record.allergiesReview)}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Current medications</h3>
              {currentMedications.length ? currentMedications.map((item, index) => (
                <div key={`${item.medicationName}-${index}`} className="mt-2 space-y-0.5">
                  <p className="text-sm font-medium text-primary">{item.medicationName}{item.strength ? ` · ${item.strength}` : ""}</p>
                  <p className="text-xs text-neutral-600">
                    {[item.dose, item.route, item.frequency].filter(Boolean).join(" · ") || "Dose and frequency not provided"}
                    {item.currentlyTaking === null ? " · taking status not confirmed" : ""}
                    {item.obtainedOutsideOnlineDoc ? " · prescribed outside OnlineDoc" : ""}
                  </p>
                </div>
              )) : <p className="mt-2 text-sm text-neutral-600">{statusText(record.medicationsReview)}</p>}
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Medical conditions</h3>
              {currentConditions.length ? currentConditions.map((item, index) => (
                <div key={`${item.conditionName}-${index}`} className="mt-2">
                  <p className="text-sm font-medium text-primary">{item.conditionName} · {item.status}</p>
                  <p className="text-xs text-neutral-600">{dateText(item.diagnosedOn, item.diagnosedYear)}</p>
                  {item.details && <p className="text-xs text-neutral-600">{item.details}</p>}
                </div>
              )) : <p className="mt-2 text-sm text-neutral-600">{statusText(record.conditionsReview)}</p>}
            </div>
          </div>

          {missingSections.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
              <h3 className="text-sm font-semibold text-amber-900">Essential information not yet answered</h3>
              <p className="mt-1 text-sm text-amber-900">{missingSections.map((section) => sectionLabels[section]).join(", ")}</p>
            </div>
          )}
          {record.status !== "completed" && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              This record is still a draft and has not been marked complete.
            </p>
          )}
          {unreviewedOptionalSections.length > 0 && (
            <p className="rounded-xl bg-neutral-50 p-3 text-sm text-neutral-700">
              Optional sections not reviewed: {unreviewedOptionalSections.map((section) => sectionLabels[section]).join(", ")}.
            </p>
          )}
          {record.reproductiveHealth.relevant === null && (
            <p className="text-xs text-neutral-500">
              No reproductive health information was provided; this section may not be relevant to the patient.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-neutral-50 p-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Previous surgeries</h3>
              {record.surgeries.length
                ? <p className="mt-1 text-sm text-neutral-700">{record.surgeries.map((item) => item.procedure).join(", ")}</p>
                : <p className="mt-1 text-xs text-neutral-600">{optionalSectionText(record, "surgeries", false)}</p>}
            </div>
            <div className="rounded-xl bg-neutral-50 p-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Hospitalisations</h3>
              {record.hospitalisations.length
                ? <p className="mt-1 text-sm text-neutral-700">{record.hospitalisations.map((item) => item.reason).join(", ")}</p>
                : <p className="mt-1 text-xs text-neutral-600">{optionalSectionText(record, "hospitalisations", false)}</p>}
            </div>
            <div className="rounded-xl bg-neutral-50 p-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Family history</h3>
              {record.familyHistory.length
                ? <p className="mt-1 text-sm text-neutral-700">{record.familyHistory.map((item) => `${item.condition} (${item.relationship})`).join(", ")}</p>
                : <p className="mt-1 text-xs text-neutral-600">{optionalSectionText(record, "familyHistory", false)}</p>}
            </div>
            <div className="rounded-xl bg-neutral-50 p-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Lifestyle</h3>
              {[record.lifestyle.smokingStatus && `Smoking: ${record.lifestyle.smokingStatus}`, record.lifestyle.alcoholUse && `Alcohol: ${record.lifestyle.alcoholUse}`, record.lifestyle.physicalActivity].filter(Boolean).length
                ? <p className="mt-1 text-sm text-neutral-700">{[record.lifestyle.smokingStatus && `Smoking: ${record.lifestyle.smokingStatus}`, record.lifestyle.alcoholUse && `Alcohol: ${record.lifestyle.alcoholUse}`, record.lifestyle.physicalActivity].filter(Boolean).join(" · ")}</p>
                : <p className="mt-1 text-xs text-neutral-600">{optionalSectionText(record, "lifestyle", false)}</p>}
            </div>
            <div className="rounded-xl bg-neutral-50 p-3 sm:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Reproductive health</h3>
              {record.reproductiveHealth.relevant === true
                ? <p className="mt-1 text-sm text-neutral-700">{[
                    record.reproductiveHealth.pregnancyStatus && `Pregnancy status: ${record.reproductiveHealth.pregnancyStatus}`,
                    record.reproductiveHealth.gravidity !== null && `Gravidity: ${record.reproductiveHealth.gravidity}`,
                    record.reproductiveHealth.parity !== null && `Parity: ${record.reproductiveHealth.parity}`,
                    record.reproductiveHealth.menstrualHistory,
                  ].filter(Boolean).join(" · ") || "Relevant details not provided"}</p>
                : <p className="mt-1 text-xs text-neutral-600">{record.reproductiveHealth.relevant === false ? "Patient indicated this section is not relevant to them." : "Not provided; may not be relevant to the patient."}</p>}
            </div>
          </div>

          <details className="rounded-xl border border-border">
            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
              View complete medical history
            </summary>
            <div className="space-y-5 border-t border-border p-4">
              <div>
                <h3 className="mb-2 text-sm font-semibold text-primary">All recorded conditions</h3>
                {record.conditions.length ? record.conditions.map((item, index) => (
                  <div key={`${item.conditionName}-${index}`} className="mb-2 rounded-lg bg-neutral-50 p-3">
                    <DataLine label="Condition" value={item.conditionName} />
                    <DataLine label="Status" value={item.status} />
                    <DataLine label="Diagnosed" value={dateText(item.diagnosedOn, item.diagnosedYear)} />
                    <DataLine label="Details" value={item.details} />
                  </div>
                )) : <p className="text-sm text-neutral-600">{statusText(record.conditionsReview)}</p>}
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold text-primary">All medications</h3>
                {record.medications.length ? record.medications.map((item, index) => (
                  <div key={`${item.medicationName}-${index}`} className="mb-2 rounded-lg bg-neutral-50 p-3">
                    <DataLine label="Medication" value={item.medicationName} />
                    <DataLine label="Status" value={item.currentlyTaking === null ? "Taking status not confirmed" : item.currentlyTaking ? "Currently taking" : "Not currently taking"} />
                    <DataLine label="Strength and dose" value={[item.strength, item.dose].filter(Boolean).join(" · ")} />
                    <DataLine label="Route and frequency" value={[item.route, item.frequency].filter(Boolean).join(" · ")} />
                    <DataLine label="Reason" value={item.reason} />
                    <DataLine label="Started" value={item.startDate || "Not provided"} />
                    {item.obtainedOutsideOnlineDoc && <DataLine label="Prescription source" value="Outside OnlineDoc" />}
                  </div>
                )) : <p className="text-sm text-neutral-600">{statusText(record.medicationsReview)}</p>}
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold text-primary">Surgical history</h3>
                {record.surgeries.length ? record.surgeries.map((item, index) => (
                  <div key={`${item.procedure}-${index}`} className="mb-2 rounded-lg bg-neutral-50 p-3">
                    <DataLine label="Procedure" value={item.procedure} />
                    <DataLine label="Date" value={dateText(item.procedureDate, item.approximateYear)} />
                    <DataLine label="Facility" value={item.facility} />
                    <DataLine label="Details" value={item.details} />
                  </div>
                )) : <p className="text-sm text-neutral-600">{record.reviewedSections.includes("surgeries") ? "No entry provided in this reviewed section." : "Not reviewed; no negative finding can be inferred."}</p>}
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold text-primary">Hospitalisations</h3>
                {record.hospitalisations.length ? record.hospitalisations.map((item, index) => (
                  <div key={`${item.reason}-${index}`} className="mb-2 rounded-lg bg-neutral-50 p-3">
                    <DataLine label="Reason" value={item.reason} />
                    <DataLine label="Facility" value={item.facility} />
                    <DataLine label="Date" value={dateText(item.admissionDate, item.approximateYear)} />
                    <DataLine label="Details" value={item.details} />
                  </div>
                )) : <p className="text-sm text-neutral-600">{record.reviewedSections.includes("hospitalisations") ? "No entry provided in this reviewed section." : "Not reviewed; no negative finding can be inferred."}</p>}
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold text-primary">Family history</h3>
                {record.familyHistory.length ? record.familyHistory.map((item, index) => (
                  <div key={`${item.condition}-${index}`} className="mb-2 rounded-lg bg-neutral-50 p-3">
                    <DataLine label="Condition" value={item.condition} />
                    <DataLine label="Relationship" value={item.relationship} />
                    <DataLine label="Details" value={item.details} />
                  </div>
                )) : <p className="text-sm text-neutral-600">{record.reviewedSections.includes("familyHistory") ? "No entry provided in this reviewed section." : "Not reviewed; no negative finding can be inferred."}</p>}
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold text-primary">Lifestyle</h3>
                <DataLine label="Smoking status" value={record.lifestyle.smokingStatus || "Not provided"} />
                <DataLine label="Alcohol use" value={record.lifestyle.alcoholUse || "Not provided"} />
                <DataLine label="Physical activity" value={record.lifestyle.physicalActivity} />
                <DataLine label="Other information" value={record.lifestyle.other} />
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold text-primary">Reproductive health</h3>
                {record.reproductiveHealth.relevant === false
                  ? <p className="text-sm text-neutral-600">Patient indicated this section is not relevant to them.</p>
                  : record.reproductiveHealth.relevant === true
                    ? <>
                        <DataLine label="Pregnancy status" value={record.reproductiveHealth.pregnancyStatus || "Not provided"} />
                        <DataLine label="Gravidity" value={record.reproductiveHealth.gravidity?.toString() ?? "Not provided"} />
                        <DataLine label="Parity" value={record.reproductiveHealth.parity?.toString() ?? "Not provided"} />
                        <DataLine label="Menstrual history" value={record.reproductiveHealth.menstrualHistory} />
                        <DataLine label="Details" value={record.reproductiveHealth.details} />
                      </>
                    : <p className="text-sm text-neutral-600">Not answered; no negative finding can be inferred.</p>}
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold text-primary">Additional information</h3>
                <DataLine label="Other chronic concerns" value={record.otherChronicConcerns} />
                <DataLine label="Additional information" value={record.additionalInformation} />
                {!record.otherChronicConcerns && !record.additionalInformation && (
                  <p className="text-sm text-neutral-600">{record.reviewedSections.includes("additionalInformation") ? "No entry provided in this reviewed section." : "Not reviewed; no negative finding can be inferred."}</p>
                )}
              </div>
              <div>
                <h3 className="mb-2 text-sm font-semibold text-primary">Supporting medical documents</h3>
                {record.documents.length ? (
                  <ul className="space-y-2">
                    {record.documents.map((document) => (
                      <li key={document.id}>
                        <a
                          href={`/api/documents/medical-history/files/${encodeURIComponent(document.id)}?consultationId=${encodeURIComponent(consultationId)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium text-brand underline underline-offset-2"
                        >
                          {document.fileName}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-neutral-600">No supporting documents attached.</p>
                )}
              </div>
            </div>
          </details>
        </div>
      )}
    </section>
  );
}
