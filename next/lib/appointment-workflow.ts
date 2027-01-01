export const appointmentStatuses = [
  "scheduled",
  "confirmed",
  "completed",
  "cancelled",
  "no_show",
] as const;

export type AppointmentStatus = (typeof appointmentStatuses)[number];
export type AppointmentActorRole = "patient" | "clinician";
export type AppointmentActionStatus = "confirmed" | "completed" | "cancelled" | "no_show";

interface DatedAppointment {
  date: string;
  status: string;
}

export function classifyPatientAppointments<T extends DatedAppointment>(appointments: T[], today: string) {
  const upcoming = appointments.filter((appointment) =>
    compareAppointmentDates(appointment.date, today) >= 0 && appointment.status === "confirmed",
  );
  const awaitingConfirmation = appointments.filter((appointment) =>
    compareAppointmentDates(appointment.date, today) >= 0 && appointment.status === "scheduled",
  );
  const past = appointments.filter((appointment) =>
    appointment.status !== "cancelled" &&
    (compareAppointmentDates(appointment.date, today) < 0 ||
      appointment.status === "completed" ||
      appointment.status === "no_show"),
  );
  const cancelled = appointments.filter((appointment) => appointment.status === "cancelled");
  return { upcoming, awaitingConfirmation, past, cancelled };
}

export function classifyClinicianAppointments<T extends DatedAppointment>(appointments: T[], today: string) {
  const todayAppointments = appointments.filter((appointment) =>
    appointment.date === today &&
    appointment.status !== "cancelled" &&
    appointment.status !== "no_show",
  );
  const upcoming = appointments.filter((appointment) =>
    compareAppointmentDates(appointment.date, today) > 0 && appointment.status === "confirmed",
  );
  const awaitingConfirmation = appointments.filter((appointment) =>
    compareAppointmentDates(appointment.date, today) >= 0 && appointment.status === "scheduled",
  );
  const pastPending = appointments.filter((appointment) =>
    compareAppointmentDates(appointment.date, today) < 0 &&
    (appointment.status === "scheduled" || appointment.status === "confirmed"),
  );
  const completed = appointments.filter((appointment) => appointment.status === "completed");
  const cancelled = appointments.filter((appointment) => appointment.status === "cancelled");
  const noShows = appointments.filter((appointment) => appointment.status === "no_show");
  return { todayAppointments, upcoming, awaitingConfirmation, pastPending, completed, cancelled, noShows };
}

export function isAppointmentStatus(value: string): value is AppointmentStatus {
  return appointmentStatuses.includes(value as AppointmentStatus);
}

export function getAvailableAppointmentActions(
  status: string,
  role: AppointmentActorRole,
  past: boolean,
): AppointmentActionStatus[] {
  if (role === "patient") {
    return (status === "scheduled" || status === "confirmed") && !past ? ["cancelled"] : [];
  }
  if (status === "scheduled") return past ? ["no_show"] : ["confirmed", "cancelled"];
  if (status === "confirmed") return past ? ["completed", "no_show"] : ["cancelled"];
  return [];
}

export function canClinicianManageAppointment(
  authenticatedClinicianId: string | null | undefined,
  assignedClinicianId: string | null | undefined,
): boolean {
  return Boolean(authenticatedClinicianId && assignedClinicianId && authenticatedClinicianId === assignedClinicianId);
}

export function isValidAppointmentDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function isValidAppointmentTime(value: string): boolean {
  if (value === "") return true;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return Boolean(match);
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function compareAppointmentDates(left: string, right: string): number {
  const leftTime = Date.parse(`${left}T00:00:00Z`);
  const rightTime = Date.parse(`${right}T00:00:00Z`);
  return Math.sign(leftTime - rightTime);
}

export function nairobiDateKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function isAppointmentPast(
  date: string,
  time: string | null,
  now = new Date(),
): boolean {
  const today = nairobiDateKey(now);
  const dateOrder = compareAppointmentDates(date, today);
  if (dateOrder < 0) return true;
  if (dateOrder > 0 || !time) return false;
  return Date.parse(`${date}T${time.slice(0, 5)}:00+03:00`) <= now.getTime();
}

export function appointmentTransitionError(
  currentStatus: string,
  nextStatus: string,
  actorRole: AppointmentActorRole,
  reason: string | undefined,
  date: string,
  time: string | null,
  now = new Date(),
): string | null {
  if (!isAppointmentStatus(currentStatus) || !isAppointmentStatus(nextStatus)) {
    return "Invalid appointment status";
  }

  if (nextStatus === "cancelled") {
    if (actorRole !== "patient" && actorRole !== "clinician") return "Appointment access required";
    if (currentStatus !== "scheduled" && currentStatus !== "confirmed") {
      return "Only scheduled or confirmed appointments can be cancelled";
    }
    if (isAppointmentPast(date, time, now)) {
      return "Past appointments cannot be cancelled; record the appointment outcome instead";
    }
    if (typeof reason !== "string" || !reason.trim() || reason.trim().length > 500) {
      return "Provide a cancellation reason of no more than 500 characters";
    }
    return null;
  }

  if (actorRole !== "clinician") return "Clinician access required";
  if (nextStatus === "confirmed" && currentStatus === "scheduled") {
    return isAppointmentPast(date, time, now) ? "Past appointments cannot be confirmed" : null;
  }
  if (nextStatus === "completed" && currentStatus === "confirmed") {
    return isAppointmentPast(date, time, now) ? null : "The appointment time has not passed";
  }
  if (nextStatus === "no_show") {
    if (currentStatus !== "scheduled" && currentStatus !== "confirmed") {
      return "Only scheduled or confirmed appointments can be marked as no-show";
    }
    if (!isAppointmentPast(date, time, now)) return "The appointment time has not passed";
    if (typeof reason !== "string" || !reason.trim() || reason.trim().length > 500) {
      return "Provide a no-show reason of no more than 500 characters";
    }
    return null;
  }
  return `Cannot change an appointment from ${currentStatus} to ${nextStatus}`;
}
