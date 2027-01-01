import { AuthGuard } from "@/components/auth/AuthGuard";
import { DashboardHeader } from "@/components/dashboard/Header";
import { DashboardShell, MetricGrid, ContentGrid } from "@/components/dashboard/DashboardShell";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { ActivityCard } from "@/components/dashboard/ActivityCard";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { QuickActionsCard } from "@/components/dashboard/QuickActionsCard";
import { MedicalHistoryOnboardingPrompt } from "@/components/medical-history/OnboardingPrompt";
import { PatientConsultationsList } from "./consultations-list";
import { getPatientOverview } from "./data";
import { localizedPath } from "@/lib/locale-path.mjs";
import { IconCalendarDue, IconPill, IconFiles, IconMessageChatbot, IconCalendarPlus, IconClipboardList, IconMessage2, IconRefresh } from "@tabler/icons-react";

const medicalHistorySectionLabels: Record<string, string> = {
  conditions: "medical conditions",
  allergies: "allergies",
  medications: "current medications",
  surgeries: "surgical history",
  hospitalisations: "hospitalisation history",
  familyHistory: "family history",
  lifestyle: "lifestyle",
  reproductiveHealth: "reproductive health",
  additionalInformation: "additional information",
};

export default async function PatientDashboard({ params }: { params: { locale: string } }) {
  const data = await getPatientOverview();

  return (
    <AuthGuard allowedRoles={["patient"]}>
      <DashboardHeader
        title="Patient Dashboard"
        description="Manage your health records and appointments"
      />

      <DashboardShell>
        {data.patientId && data.medicalHistory && (
          <>
            <MedicalHistoryOnboardingPrompt
              patientId={data.patientId}
              complete={data.medicalHistory.complete}
            />
            <ActivityCard title="Medical History">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className={`text-sm font-semibold ${data.medicalHistory.complete ? "text-green-700" : "text-amber-800"}`}>
                    {data.medicalHistory.complete ? "Essential information complete" : "Needs your attention"}
                  </p>
                  <p className="mt-1 text-sm text-neutral-600">
                    {data.medicalHistory.lastUpdatedAt
                      ? `Last updated ${data.medicalHistory.lastUpdatedAt.toLocaleDateString()}`
                      : "No medical history saved yet"}
                  </p>
                  {data.medicalHistory.missingSections.length > 0 && (
                    <p className="mt-2 text-sm text-neutral-600">
                      Essential sections to answer: {data.medicalHistory.missingSections.map((section) => medicalHistorySectionLabels[section]).join(", ")}.
                    </p>
                  )}
                  {data.medicalHistory.missingSections.length === 0 && !data.medicalHistory.complete && (
                    <p className="mt-2 text-sm text-neutral-600">
                      Your answers are saved as a draft. Review the record and mark it complete when ready.
                    </p>
                  )}
                  {data.medicalHistory.unreviewedOptionalSections.length > 0 && (
                    <p className="mt-2 text-xs text-neutral-500">
                      Optional sections not yet reviewed: {data.medicalHistory.unreviewedOptionalSections.map((section) => medicalHistorySectionLabels[section]).join(", ")}.
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <a href={localizedPath(params.locale, "/dashboard/patient/medical-history")} className="inline-flex min-h-10 items-center justify-center rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover">
                    {data.medicalHistory.exists ? "Review or update" : "Complete history"}
                  </a>
                  {data.medicalHistory.exists && (
                    <a href="/api/documents/medical-history" className="inline-flex min-h-10 items-center justify-center rounded-lg border border-border px-4 py-2 text-sm font-medium text-primary hover:bg-neutral-50">
                      Download PDF
                    </a>
                  )}
                </div>
              </div>
            </ActivityCard>
          </>
        )}

        <MetricGrid>
          <MetricCard
            title="Active Consultations"
            value={String(data.activeConsultations)}
            description="In progress"
            icon={<IconMessageChatbot size={20} />}
          />
          <MetricCard
            title="Upcoming Appointments"
            value={String(data.upcomingAppointments)}
            description="Next 30 days"
            icon={<IconCalendarDue size={20} />}
          />
          <MetricCard
            title="Prescriptions"
            value={String(data.prescriptions)}
            description="Active"
            icon={<IconPill size={20} />}
          />
          <MetricCard
            title="Medical Records"
            value={String(data.medicalRecords)}
            description="On file"
            icon={<IconFiles size={20} />}
          />
        </MetricGrid>

        <ContentGrid>
          <PatientConsultationsList consultations={data.recentConsultations} />
          <ActivityCard title="Upcoming Appointments">
            {data.appointments.length > 0 ? (
              <div className="divide-y divide-border">
                {data.appointments.map((apt: any) => (
                  <div key={apt.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-medium text-primary">{apt.title}</p>
                      <p className="text-xs text-neutral-500">
                        {new Date(apt.date).toLocaleDateString()} at {apt.time}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-brand bg-brand/10 px-2 py-1 rounded-lg">
                      {apt.status}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<IconCalendarDue size={24} />}
                title="No upcoming appointments"
                description="Book a consultation with a clinician to get started."
              />
            )}
          </ActivityCard>
        </ContentGrid>

        <QuickActionsCard
          actions={[
            { label: "New Consultation", icon: <IconMessageChatbot size={18} />, href: "/dashboard/patient/consultations/new" },
            { label: "Book Appointment", icon: <IconCalendarPlus size={18} /> },
            { label: "View Records", icon: <IconClipboardList size={18} /> },
            { label: "Request Refill", icon: <IconRefresh size={18} /> },
          ]}
        />
      </DashboardShell>
    </AuthGuard>
  );
}
