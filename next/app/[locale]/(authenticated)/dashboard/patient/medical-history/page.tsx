import { AuthGuard } from "@/components/auth/AuthGuard";
import { DashboardHeader } from "@/components/dashboard/Header";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { MedicalHistoryForm } from "@/components/medical-history/MedicalHistoryForm";
import { getMyMedicalHistory } from "@/lib/actions/medical-history";

export default async function PatientMedicalHistoryPage() {
  const record = await getMyMedicalHistory();

  return (
    <AuthGuard allowedRoles={["patient"]}>
      <DashboardHeader
        title="Patient Medical History"
        description="Keep your longitudinal health information current for your care team."
      />
      <DashboardShell>
        <div className="mx-auto max-w-4xl space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-neutral-600">
              This record is patient-reported and separate from consultation symptoms and clinician notes.
            </p>
            {record && (
              <a
                href="/api/documents/medical-history"
                className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border bg-white px-4 py-2 text-sm font-medium text-primary hover:bg-neutral-50"
              >
                Download your history PDF
              </a>
            )}
          </div>
          <MedicalHistoryForm record={record} />
        </div>
      </DashboardShell>
    </AuthGuard>
  );
}
