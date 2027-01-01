"use client";

import { useEffect, useRef, useState } from "react";
import { AuthGuard } from "@/components/auth/AuthGuard";
import { DashboardHeader } from "@/components/dashboard/Header";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { ActivityCard } from "@/components/dashboard/ActivityCard";
import { AppointmentActions } from "@/components/appointments/AppointmentActions";
import { AppointmentStatusBadge } from "@/components/appointments/AppointmentStatusBadge";
import { MedicalHistoryGateNotice } from "@/components/medical-history/GateNotice";
import type { MedicalHistorySection } from "@/lib/patient-medical-history";
import { IconCalendarDue, IconPlus, IconX } from "@tabler/icons-react";
import {
  bookAppointment,
  getAvailableClinicians,
  requestAppointmentReschedule,
} from "@/lib/actions/appointments";
import { classifyPatientAppointments, compareAppointmentDates } from "@/lib/appointment-workflow";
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
  cancellationReason: string | null;
  rescheduledFromId: string | null;
  rescheduledToId: string | null;
  clinicianName: string;
  clinicianSpecialization: string | null;
}

interface Clinician {
  id: string;
  name: string;
  specialization: string | null;
}

const formatDate = (date: string) => format(parseISO(date), "MMM d, yyyy");
const typeLabel = (type: string) => type.replaceAll("_", " ");

export function PatientAppointmentsClient({
  appointments: initial,
  today,
}: {
  appointments: Appointment[];
  today: string;
}) {
  const [list, setList] = useState(initial);
  const [showForm, setShowForm] = useState(false);
  const [clinicians, setClinicians] = useState<Clinician[]>([]);
  const [loadingClinicians, setLoadingClinicians] = useState(false);
  const [form, setForm] = useState({ clinicianId: "", title: "", date: "", time: "", type: "in_person" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [missingHistorySections, setMissingHistorySections] = useState<MedicalHistorySection[] | null>(null);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleForm, setRescheduleForm] = useState({ date: "", time: "", reason: "" });
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleError, setRescheduleError] = useState("");
  const bookingRequestId = useRef<string | null>(null);
  const rescheduleRequestId = useRef<string | null>(null);

  useEffect(() => {
    if (!showForm) return;
    let active = true;
    setLoadingClinicians(true);
    getAvailableClinicians()
      .then((options) => {
        if (active) {
          setClinicians(options);
          setLoadingClinicians(false);
        }
      })
      .catch(() => {
        if (active) {
          setFormError("Could not load clinicians. Please try again.");
          setLoadingClinicians(false);
        }
      });
    return () => {
      active = false;
    };
  }, [showForm]);

  const { upcoming, awaitingConfirmation, past, cancelled } = classifyPatientAppointments(list, today);
  const dateNotPast = (appointment: Appointment) => compareAppointmentDates(appointment.date, today) >= 0;

  const handleBook = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.clinicianId || !form.title || !form.date) {
      setFormError("Please fill in the required fields.");
      return;
    }
    setSaving(true);
    setFormError("");
    setMissingHistorySections(null);
    bookingRequestId.current ??= crypto.randomUUID();
    try {
      const result = await bookAppointment({ ...form, requestId: bookingRequestId.current });
      if (result.error || !result.appointment) {
        if (result.code === "MEDICAL_HISTORY_INCOMPLETE") {
          setMissingHistorySections(result.missingSections);
        }
        setFormError(result.error ?? "Could not save the appointment. Please retry.");
        return;
      }
      setList((current) => current.some((appointment) => appointment.id === result.appointment.id)
        ? current
        : [...current, result.appointment!]);
      bookingRequestId.current = null;
      setShowForm(false);
      setForm({ clinicianId: "", title: "", date: "", time: "", type: "in_person" });
    } catch {
      setFormError("Could not save the appointment. Please retry.");
    } finally {
      setSaving(false);
    }
  };

  const handleReschedule = async (event: React.FormEvent, appointmentId: string) => {
    event.preventDefault();
    setRescheduling(true);
    setRescheduleError("");
    rescheduleRequestId.current ??= crypto.randomUUID();
    try {
      const result = await requestAppointmentReschedule(appointmentId, {
        ...rescheduleForm,
        requestId: rescheduleRequestId.current,
      });
      if (result.error || !result.appointment) {
        setRescheduleError(result.error ?? "Could not reschedule. Please retry.");
        return;
      }
      setList((current) => {
        const next = current.map((appointment) =>
          appointment.id === appointmentId
            ? {
              ...appointment,
              status: "cancelled",
              cancellationReason: `Rescheduled: ${rescheduleForm.reason.trim()}`,
              rescheduledToId: result.appointment!.id,
            }
            : appointment,
        );
        return next.some((appointment) => appointment.id === result.appointment!.id)
          ? next
          : [...next, result.appointment!];
      });
      rescheduleRequestId.current = null;
      setRescheduleId(null);
      setRescheduleForm({ date: "", time: "", reason: "" });
    } catch {
      setRescheduleError("Could not reschedule. Please retry.");
    } finally {
      setRescheduling(false);
    }
  };

  const renderAppointments = (appointments: Appointment[], emptyMessage: string) => (
    appointments.length === 0 ? (
      <div className="flex flex-col items-center justify-center py-10 text-neutral-400">
        <IconCalendarDue size={36} stroke={1.5} />
        <p className="mt-3 text-sm text-neutral-500 font-secondary">{emptyMessage}</p>
      </div>
    ) : (
      <div className="space-y-3">
        {appointments.map((appointment) => (
          <article key={appointment.id} className="space-y-3 rounded-xl border border-border p-4 hover:border-brand/20">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="break-words text-sm font-semibold text-primary">{appointment.title}</h3>
                <p className="mt-1 text-sm text-neutral-700">
                  {appointment.clinicianName}
                  {appointment.clinicianSpecialization && ` · ${appointment.clinicianSpecialization}`}
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  {formatDate(appointment.date)}
                  {appointment.time && ` at ${appointment.time.slice(0, 5)} EAT`}
                  {appointment.duration && ` · ${appointment.duration} min`}
                  {` · ${typeLabel(appointment.type)}`}
                </p>
                <div className="mt-3 flex flex-wrap gap-3 text-xs font-medium text-brand">
                  <a href={`/dashboard/patient/appointments/${appointment.id}`} className="hover:underline">View details</a>
                  <a href={`/dashboard/patient/appointments/${appointment.id}#clinician`} className="hover:underline">Clinician information</a>
                </div>
              </div>
              <AppointmentStatusBadge status={appointment.status} />
            </div>
            {appointment.cancellationReason && (
              <p className="text-xs text-neutral-600">Cancellation reason: {appointment.cancellationReason}</p>
            )}
            {appointment.rescheduledToId && (
              <a className="text-xs font-medium text-brand hover:underline" href={`/dashboard/patient/appointments/${appointment.rescheduledToId}`}>
                View replacement appointment
              </a>
            )}
            {(appointment.status === "scheduled" || appointment.status === "confirmed") && dateNotPast(appointment) && (
              <div className="flex flex-wrap items-center gap-3">
                <AppointmentActions
                  appointmentId={appointment.id}
                  status={appointment.status}
                  role="patient"
                  date={appointment.date}
                  time={appointment.time}
                  onUpdated={(status, reason) => setList((current) => current.map((item) =>
                    item.id === appointment.id ? { ...item, status, cancellationReason: reason ?? item.cancellationReason } : item,
                  ))}
                />
                <button
                  type="button"
                  onClick={() => {
                    setRescheduleId(appointment.id);
                    setRescheduleError("");
                    rescheduleRequestId.current = null;
                  }}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-primary hover:bg-neutral-50"
                >
                  Request reschedule
                </button>
              </div>
            )}
            {rescheduleId === appointment.id && (
              <form onSubmit={(event) => handleReschedule(event, appointment.id)} className="space-y-3 rounded-xl bg-neutral-50 p-4">
                <p className="text-sm font-semibold text-primary">Choose a replacement date and time</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs text-neutral-600">
                    Date *
                    <input
                      type="date"
                      value={rescheduleForm.date}
                      onChange={(event) => setRescheduleForm({ ...rescheduleForm, date: event.target.value })}
                      required
                      className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs text-neutral-600">
                    Time
                    <input
                      type="time"
                      value={rescheduleForm.time}
                      onChange={(event) => setRescheduleForm({ ...rescheduleForm, time: event.target.value })}
                      className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                    />
                  </label>
                </div>
                <label className="block text-xs text-neutral-600">
                  Reason *
                  <textarea
                    value={rescheduleForm.reason}
                    onChange={(event) => setRescheduleForm({ ...rescheduleForm, reason: event.target.value })}
                    maxLength={500}
                    required
                    rows={2}
                    className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                  />
                </label>
                {rescheduleError && <p role="alert" className="text-xs text-red-600">{rescheduleError}</p>}
                <div className="flex gap-2">
                  <button type="submit" disabled={rescheduling} className="rounded-lg bg-brand px-3 py-2 text-xs font-medium text-white disabled:opacity-50">
                    {rescheduling ? "Rescheduling..." : "Confirm reschedule"}
                  </button>
                  <button type="button" onClick={() => setRescheduleId(null)} disabled={rescheduling} className="rounded-lg border border-border px-3 py-2 text-xs font-medium text-primary">
                    Keep current appointment
                  </button>
                </div>
              </form>
            )}
          </article>
        ))}
      </div>
    )
  );

  return (
    <AuthGuard allowedRoles={["patient"]}>
      <DashboardHeader title="Appointments" description="Manage your medical appointments" />
      <DashboardShell>
        <ActivityCard
          title="Upcoming Appointments"
          action={
            <button
              type="button"
              onClick={() => {
                setShowForm(true);
                setFormError("");
              }}
              className="flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-white transition-colors hover:bg-brand-hover"
            >
              <IconPlus size={16} />
              Book New
            </button>
          }
        >
          {showForm && (
            <form onSubmit={handleBook} className="mb-4 space-y-3 rounded-xl border-2 border-brand/20 bg-brand/5 p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-primary">Book New Appointment</p>
                <button type="button" onClick={() => setShowForm(false)} aria-label="Close booking form" className="text-neutral-400 hover:text-neutral-600">
                  <IconX size={18} />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="text-xs text-neutral-500 sm:col-span-2">
                  Clinician *
                  <select
                    value={form.clinicianId}
                    onChange={(event) => setForm({ ...form, clinicianId: event.target.value })}
                    required
                    className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Select a clinician</option>
                    {clinicians.map((clinician) => (
                      <option key={clinician.id} value={clinician.id}>
                        {clinician.name}{clinician.specialization ? ` · ${clinician.specialization}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-neutral-500 sm:col-span-2">
                  Title *
                  <input
                    type="text"
                    value={form.title}
                    onChange={(event) => setForm({ ...form, title: event.target.value })}
                    placeholder="e.g. Annual checkup"
                    maxLength={120}
                    required
                    className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs text-neutral-500">
                  Date *
                  <input
                    type="date"
                    value={form.date}
                    onChange={(event) => setForm({ ...form, date: event.target.value })}
                    required
                    className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs text-neutral-500">
                  Time (East Africa Time)
                  <input
                    type="time"
                    value={form.time}
                    onChange={(event) => setForm({ ...form, time: event.target.value })}
                    className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                  />
                </label>
                <label className="text-xs text-neutral-500 sm:col-span-2">
                  Type
                  <select
                    value={form.type}
                    onChange={(event) => setForm({ ...form, type: event.target.value })}
                    className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                  >
                    <option value="in_person">In Person</option>
                    <option value="video">Video Call</option>
                  </select>
                </label>
              </div>
              {loadingClinicians && <p className="text-xs text-neutral-500">Loading approved clinicians...</p>}
              {!loadingClinicians && clinicians.length === 0 && !formError && (
                <p className="text-xs text-neutral-500">No clinicians are currently accepting appointments.</p>
              )}
              {formError && <p role="alert" className="text-xs text-red-600">{formError}</p>}
              {missingHistorySections && <MedicalHistoryGateNotice missingSections={missingHistorySections} />}
              <button type="submit" disabled={saving || loadingClinicians || clinicians.length === 0} className="w-full rounded-xl bg-brand px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-hover disabled:opacity-50">
                {saving ? "Booking..." : "Confirm Booking"}
              </button>
            </form>
          )}
          {renderAppointments(upcoming, "No upcoming appointments")}
        </ActivityCard>

        <ActivityCard title="Awaiting Confirmation">
          {renderAppointments(awaitingConfirmation, "No appointments are awaiting confirmation")}
        </ActivityCard>

        <ActivityCard title="Past Appointments">
          {renderAppointments(past, "No past appointments")}
        </ActivityCard>

        <ActivityCard title="Cancelled Appointments">
          {renderAppointments(cancelled, "No cancelled appointments")}
        </ActivityCard>
      </DashboardShell>
    </AuthGuard>
  );
}
