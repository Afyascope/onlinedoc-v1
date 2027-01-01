"use client";

import { useRouter } from "next/navigation";
import { AppointmentActions } from "@/components/appointments/AppointmentActions";
import { AppointmentStatusBadge } from "@/components/appointments/AppointmentStatusBadge";
import { ActivityCard } from "@/components/dashboard/ActivityCard";
import { DashboardHeader } from "@/components/dashboard/Header";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { isAppointmentPast } from "@/lib/appointment-workflow";
import { format, parseISO } from "date-fns";

interface AppointmentDetailsData {
  id: string;
  patientId: string;
  clinicianId: string;
  title: string;
  date: string;
  time: string | null;
  duration: number | null;
  type: string;
  status: string;
  createdAt: Date;
  confirmedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  cancellationReason: string | null;
  noShowAt: Date | null;
  rescheduledFromId: string | null;
  rescheduledToId: string | null;
  patientName: string;
  clinicianName: string;
  clinicianSpecialization: string | null;
  clinicianQualifications: string | null;
}

interface AppointmentHistoryItem {
  id: string;
  previousStatus: string | null;
  newStatus: string;
  reason: string | null;
  createdAt: Date;
  changedByName: string;
}

function localTimestamp(value: Date) {
  return new Intl.DateTimeFormat("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Nairobi",
  }).format(new Date(value));
}

export function AppointmentDetails({
  appointment,
  history,
  role,
}: {
  appointment: AppointmentDetailsData;
  history: AppointmentHistoryItem[];
  role: "patient" | "clinician";
}) {
  const router = useRouter();
  const otherPartyPath = role === "patient"
    ? "#clinician"
    : `/dashboard/clinician/patients/${appointment.patientId}?appointmentId=${appointment.id}`;

  return (
    <>
      <DashboardHeader title="Appointment details" description="Review appointment information and status history" />
      <DashboardShell>
        <ActivityCard
          title={appointment.title}
          action={<AppointmentStatusBadge status={appointment.status} />}
        >
          <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-neutral-500">Appointment ID</dt>
              <dd className="mt-1 break-all font-medium text-primary">{appointment.id}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Booking date</dt>
              <dd className="mt-1 text-primary">{localTimestamp(appointment.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Appointment date</dt>
              <dd className="mt-1 text-primary">
                {format(parseISO(appointment.date), "MMMM d, yyyy")}
                {appointment.time && ` at ${appointment.time.slice(0, 5)} EAT`}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Duration</dt>
              <dd className="mt-1 text-primary">{appointment.duration ? `${appointment.duration} minutes` : "Not specified"}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Consultation type</dt>
              <dd className="mt-1 capitalize text-primary">{appointment.type.replaceAll("_", " ")}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Current status</dt>
              <dd className="mt-1 text-primary">{appointment.status.replaceAll("_", " ")}</dd>
            </div>
          </dl>

          <div className="mt-6 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
            <section id="patient">
              <h2 className="text-xs font-medium text-neutral-500">Patient</h2>
              <p className="mt-1 text-sm font-semibold text-primary">{appointment.patientName}</p>
              {role === "clinician" && (
                <a href={otherPartyPath} className="mt-2 inline-block text-xs font-medium text-brand hover:underline">
                  View patient profile
                </a>
              )}
            </section>
            <section id="clinician">
              <h2 className="text-xs font-medium text-neutral-500">Clinician</h2>
              <p className="mt-1 text-sm font-semibold text-primary">{appointment.clinicianName}</p>
              {appointment.clinicianSpecialization && (
                <p className="mt-1 text-sm text-neutral-600">{appointment.clinicianSpecialization}</p>
              )}
              {appointment.clinicianQualifications && (
                <p className="mt-1 text-xs text-neutral-500">{appointment.clinicianQualifications}</p>
              )}
            </section>
          </div>

          {appointment.cancellationReason && (
            <p className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              Cancellation reason: {appointment.cancellationReason}
            </p>
          )}
          {appointment.rescheduledFromId && (
            <p className="mt-4 text-sm text-neutral-600">
              Replacement for{" "}
              <a className="font-medium text-brand hover:underline" href={role === "patient"
                ? `/dashboard/patient/appointments/${appointment.rescheduledFromId}`
                : `/dashboard/clinician/schedule/${appointment.rescheduledFromId}`}>
                appointment {appointment.rescheduledFromId}
              </a>
            </p>
          )}
          {appointment.rescheduledToId && (
            <p className="mt-4 text-sm text-neutral-600">
              Rescheduled to{" "}
              <a className="font-medium text-brand hover:underline" href={role === "patient"
                ? `/dashboard/patient/appointments/${appointment.rescheduledToId}`
                : `/dashboard/clinician/schedule/${appointment.rescheduledToId}`}>
                appointment {appointment.rescheduledToId}
              </a>
            </p>
          )}
          {(["scheduled", "confirmed"].includes(appointment.status) &&
            (role === "clinician" || !isAppointmentPast(appointment.date, appointment.time))) && (
            <div className="mt-5 border-t border-border pt-4">
              <AppointmentActions
                appointmentId={appointment.id}
                status={appointment.status}
                role={role}
                date={appointment.date}
                time={appointment.time}
                onUpdated={() => router.refresh()}
              />
            </div>
          )}
          <a href={role === "patient" ? "/dashboard/patient/appointments" : "/dashboard/clinician/schedule"} className="mt-5 inline-block text-sm font-medium text-brand hover:underline">
            Back to appointments
          </a>
        </ActivityCard>

        <ActivityCard title="Status history">
          {history.length === 0 ? (
            <p className="py-6 text-sm text-neutral-500">No status changes have been recorded for this appointment.</p>
          ) : (
            <ol className="space-y-4">
              {history.map((entry) => (
                <li key={entry.id} className="border-l-2 border-brand/20 pl-4">
                  <p className="text-sm font-medium text-primary">
                    {entry.previousStatus ? `${entry.previousStatus.replaceAll("_", " ")} → ` : ""}
                    {entry.newStatus.replaceAll("_", " ")}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {entry.changedByName} · {localTimestamp(entry.createdAt)}
                  </p>
                  {entry.reason && <p className="mt-1 break-words text-sm text-neutral-600">{entry.reason}</p>}
                </li>
              ))}
            </ol>
          )}
        </ActivityCard>
      </DashboardShell>
    </>
  );
}
