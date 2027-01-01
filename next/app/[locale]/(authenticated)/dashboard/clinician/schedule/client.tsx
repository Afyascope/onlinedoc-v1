"use client";

import { useState } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { DashboardHeader } from "@/components/dashboard/Header";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { MetricGrid } from "@/components/dashboard/DashboardShell";
import { MetricCard } from "@/components/dashboard/MetricCard";
import { ActivityCard } from "@/components/dashboard/ActivityCard";
import { AppointmentActions } from "@/components/appointments/AppointmentActions";
import { AppointmentStatusBadge } from "@/components/appointments/AppointmentStatusBadge";
import { IconCalendarDue, IconCalendarStats, IconClock } from "@tabler/icons-react";
import { classifyClinicianAppointments, compareAppointmentDates } from "@/lib/appointment-workflow";
import { format, parseISO } from "date-fns";

interface Appointment {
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
  patientName: string;
}

const formatDate = (date: string) => format(parseISO(date), "MMM d, yyyy");
const typeLabel = (type: string) => type.replaceAll("_", " ");

export function ClinicianScheduleClient({
  appointments: initial,
  today,
}: {
  appointments: Appointment[];
  today: string;
}) {
  const [list, setList] = useState(initial);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const visible = list.filter((appointment) =>
    (!fromDate || compareAppointmentDates(appointment.date, fromDate) >= 0) &&
    (!toDate || compareAppointmentDates(appointment.date, toDate) <= 0),
  );
  const {
    todayAppointments,
    upcoming,
    awaitingConfirmation,
    pastPending,
    completed,
    cancelled,
    noShows,
  } = classifyClinicianAppointments(visible, today);

  const renderAppointments = (appointments: Appointment[], emptyMessage: string) => (
    appointments.length === 0 ? (
      <div className="flex flex-col items-center justify-center py-10 text-neutral-400">
        <IconCalendarDue size={36} stroke={1.5} />
        <p className="mt-3 text-sm text-neutral-500 font-secondary">{emptyMessage}</p>
      </div>
    ) : (
      <div className="space-y-3">
        {appointments.map((appointment) => (
          <article key={appointment.id} className="flex flex-col gap-3 rounded-xl border border-border p-4 hover:border-brand/20 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="break-words text-sm font-semibold text-primary">{appointment.title}</p>
              <p className="mt-1 text-sm text-neutral-700">{appointment.patientName}</p>
              <p className="mt-1 text-xs capitalize text-neutral-500">
                {formatDate(appointment.date)}
                {appointment.time && ` at ${appointment.time.slice(0, 5)} EAT`}
                {appointment.duration && ` · ${appointment.duration} min`}
                {` · ${typeLabel(appointment.type)}`}
              </p>
              <div className="mt-3 flex flex-wrap gap-3 text-xs font-medium text-brand">
                <a href={`/dashboard/clinician/schedule/${appointment.id}`} className="hover:underline">View details</a>
                <a href={`/dashboard/clinician/patients/${appointment.patientId}?appointmentId=${appointment.id}`} className="hover:underline">View patient profile</a>
              </div>
              <div className="mt-3">
                <AppointmentActions
                  appointmentId={appointment.id}
                  status={appointment.status}
                  role="clinician"
                  date={appointment.date}
                  time={appointment.time}
                  onUpdated={(status) => setList((current) => current.map((item) =>
                    item.id === appointment.id ? { ...item, status } : item,
                  ))}
                />
              </div>
            </div>
            <AppointmentStatusBadge status={appointment.status} />
          </article>
        ))}
      </div>
    )
  );

  return (
    <AuthGuard allowedRoles={["clinician"]}>
      <DashboardHeader title="Schedule" description="Manage your appointments" />
      <DashboardShell>
        <ActivityCard title="Date filters">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-neutral-600">
              From
              <input
                type="date"
                value={fromDate}
                onChange={(event) => setFromDate(event.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="text-xs text-neutral-600">
              To
              <input
                type="date"
                value={toDate}
                onChange={(event) => setToDate(event.target.value)}
                className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
              />
            </label>
          </div>
        </ActivityCard>

        <MetricGrid columns={2}>
          <MetricCard title="Today's Appointments" value={todayAppointments.length} icon={<IconCalendarStats size={20} />} />
          <MetricCard title="Upcoming Confirmed" value={upcoming.length} icon={<IconClock size={20} />} />
        </MetricGrid>

        <ActivityCard title="Today's Appointments">
          {renderAppointments(todayAppointments, "No appointments scheduled for today")}
        </ActivityCard>
        <ActivityCard title="Awaiting Confirmation">
          {renderAppointments(awaitingConfirmation, "No appointments are awaiting confirmation")}
        </ActivityCard>
        <ActivityCard title="Past Appointments Needing Review">
          {renderAppointments(pastPending, "No past appointments need a status update")}
        </ActivityCard>
        <ActivityCard title="Upcoming Appointments">
          {renderAppointments(upcoming, "No upcoming confirmed appointments")}
        </ActivityCard>
        <ActivityCard title="Completed Appointments">
          {renderAppointments(completed, "No completed appointments")}
        </ActivityCard>
        <ActivityCard title="Cancelled Appointments">
          {renderAppointments(cancelled, "No cancelled appointments")}
        </ActivityCard>
        <ActivityCard title="No-show Appointments">
          {renderAppointments(noShows, "No no-show appointments")}
        </ActivityCard>
      </DashboardShell>
    </AuthGuard>
  );
}
