"use server";

import { db } from "@/db";
import { appointmentStatusHistory, appointments, clinicianProfiles, notifications, user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { getClinicianStatus } from "@/lib/clinician-status";
import { hasCompletedPatientProfile } from "@/lib/patient-profile-server";
import { getPatientMedicalHistoryCompletion } from "@/lib/patient-medical-history-server";
import { canBookRegularAppointment } from "@/lib/patient-medical-history";
import { assertPatientConsent, getRequestConsentLocale } from "@/lib/consent/server";
import {
  appointmentTransitionError,
  canClinicianManageAppointment,
  compareAppointmentDates,
  isAppointmentPast,
  isUuid,
  isValidAppointmentDate,
  isValidAppointmentTime,
  nairobiDateKey,
  type AppointmentStatus,
} from "@/lib/appointment-workflow";
import { and, asc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { appUrl, sendEmail } from "@/lib/email/send";

const patientAppointmentsPath = "/dashboard/patient/appointments";
const clinicianSchedulePath = "/dashboard/clinician/schedule";

class AppointmentTransactionAbort extends Error {}

type BookingInput = {
  clinicianId: string;
  title: string;
  date: string;
  time: string;
  type: string;
  requestId: string;
};

function validateBooking(data: BookingInput): string | null {
  if (
    !data ||
    typeof data !== "object" ||
    typeof data.clinicianId !== "string" ||
    data.clinicianId.length < 1 ||
    data.clinicianId.length > 255 ||
    typeof data.title !== "string" ||
    data.title.trim().length < 1 ||
    data.title.trim().length > 120 ||
    typeof data.date !== "string" ||
    !isValidAppointmentDate(data.date) ||
    typeof data.time !== "string" ||
    !isValidAppointmentTime(data.time) ||
    !["in_person", "video"].includes(data.type) ||
    typeof data.requestId !== "string" ||
    !isUuid(data.requestId)
  ) {
    return "Enter valid appointment details";
  }
  if (compareAppointmentDates(data.date, nairobiDateKey()) < 0 || isAppointmentPast(data.date, data.time || null)) {
    return "Choose an appointment date and time that has not passed";
  }
  return null;
}

async function notifyByEmail(input: {
  email: string;
  name: string;
  subject: string;
  update: string;
  date: string;
  url: string;
}) {
  try {
    const result = await sendEmail({
      to: input.email,
      subject: input.subject,
      template: "appointment-update",
      props: {
        name: input.name,
        update: input.update,
        date: input.date,
        url: appUrl(input.url),
      },
    });
    if (!result.success) {
      console.error("Appointment email delivery failed", {
        subject: input.subject,
        error: result.error,
      });
    }
  } catch (error) {
    console.error("Appointment email delivery failed", {
      subject: input.subject,
      error: error instanceof Error ? error.message : "Unknown email error",
    });
  }
}

async function getAppointmentCard(appointmentId: string, patientId: string) {
  const clinician = alias(user, "appointment_clinician");
  const [row] = await db
    .select({
      id: appointments.id,
      patientId: appointments.patientId,
      clinicianId: appointments.clinicianId,
      title: appointments.title,
      date: appointments.date,
      time: appointments.time,
      duration: appointments.duration,
      type: appointments.type,
      status: appointments.status,
      createdAt: appointments.createdAt,
      cancellationReason: appointments.cancellationReason,
      rescheduledFromId: appointments.rescheduledFromId,
      rescheduledToId: appointments.rescheduledToId,
      clinicianName: clinician.name,
      clinicianSpecialization: clinicianProfiles.specialization,
    })
    .from(appointments)
    .innerJoin(clinician, eq(appointments.clinicianId, clinician.id))
    .leftJoin(clinicianProfiles, eq(clinicianProfiles.userId, clinician.id))
    .where(and(eq(appointments.id, appointmentId), eq(appointments.patientId, patientId)))
    .limit(1);
  return row;
}

export async function bookAppointment(data: BookingInput) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return { error: "Not authenticated" };
  if (session.user.role !== "patient") return { error: "Patient access required" };
  const validationError = validateBooking(data);
  if (validationError) return { error: validationError };
  if (!(await hasCompletedPatientProfile(session.user))) {
    return { error: "Complete your patient profile before booking an appointment." };
  }
  const history = await getPatientMedicalHistoryCompletion(session.user.id);
  if (!canBookRegularAppointment(history.complete)) {
    return {
      error: "Complete essential medical history before booking a regular appointment.",
      code: "MEDICAL_HISTORY_INCOMPLETE",
      missingSections: history.missingSections,
    };
  }
  try {
    await assertPatientConsent(session.user, await getRequestConsentLocale());
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Accept the Patient Consent and Agreement before booking an appointment.",
    };
  }

  const [clinician] = await db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(user)
    .innerJoin(clinicianProfiles, eq(clinicianProfiles.userId, user.id))
    .where(and(
      eq(user.id, data.clinicianId),
      eq(user.role, "clinician"),
      eq(user.clinicianStatus, "APPROVED"),
      eq(clinicianProfiles.isAcceptingPatients, true),
    ))
    .limit(1);
  if (!clinician) return { error: "Clinician is not available" };

  const appointmentId = crypto.randomUUID();
  const now = new Date();
  const created = await db.transaction(async (tx) => {
    const [appointment] = await tx
      .insert(appointments)
      .values({
        id: appointmentId,
        bookingRequestId: data.requestId,
        patientId: session.user.id,
        clinicianId: data.clinicianId,
        title: data.title.trim(),
        date: data.date,
        time: data.time || null,
        type: data.type,
        status: "scheduled",
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing({ target: appointments.bookingRequestId })
      .returning({ id: appointments.id });

    if (!appointment) {
      const [existing] = await tx
        .select({ id: appointments.id, rescheduledFromId: appointments.rescheduledFromId })
        .from(appointments)
        .where(and(
          eq(appointments.patientId, session.user.id),
          eq(appointments.bookingRequestId, data.requestId),
        ))
        .limit(1);
      return { appointmentId: existing?.id, created: false };
    }

    await tx.insert(appointmentStatusHistory).values({
      id: crypto.randomUUID(),
      appointmentId: appointment.id,
      previousStatus: null,
      newStatus: "scheduled",
      changedBy: session.user.id,
      createdAt: now,
    });
    await tx.insert(notifications).values([
      {
        id: crypto.randomUUID(),
        userId: session.user.id,
        type: "appointment_booked",
        title: "Appointment booked",
        body: "Your appointment is awaiting clinician confirmation.",
        link: `${patientAppointmentsPath}/${appointment.id}`,
        createdAt: now,
      },
      {
        id: crypto.randomUUID(),
        userId: clinician.id,
        type: "appointment_booked",
        title: "New appointment booking",
        body: "A patient has booked an appointment. Review it in your schedule.",
        link: `${clinicianSchedulePath}/${appointment.id}`,
        createdAt: now,
      },
    ]);
    return { appointmentId: appointment.id, created: true };
  });

  if (!created.appointmentId) return { error: "Could not save this appointment. Please try again." };
  const appointment = await getAppointmentCard(created.appointmentId, session.user.id);
  if (!appointment) return { error: "Appointment was saved but could not be loaded. Refresh your appointments." };

  if (created.created) {
    const date = `${appointment.date}${appointment.time ? ` at ${appointment.time.slice(0, 5)} (EAT)` : ""}`;
    await Promise.all([
      notifyByEmail({
        email: session.user.email,
        name: session.user.name,
        subject: "Appointment booking received",
        update: "Your appointment booking has been received",
        date,
        url: `${patientAppointmentsPath}/${appointment.id}`,
      }),
      notifyByEmail({
        email: clinician.email,
        name: clinician.name,
        subject: "New appointment booking",
        update: "A patient has booked an appointment",
        date,
        url: `${clinicianSchedulePath}/${appointment.id}`,
      }),
    ]);
  }

  revalidatePath(patientAppointmentsPath);
  revalidatePath(clinicianSchedulePath);
  return { appointment };
}

export async function requestAppointmentReschedule(
  appointmentId: string,
  data: { date: string; time: string; requestId: string; reason: string },
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return { error: "Not authenticated" };
  if (session.user.role !== "patient") return { error: "Patient access required" };
  if (!isUuid(appointmentId)) return { error: "Invalid appointment" };
  if (!data || typeof data !== "object") return { error: "Enter valid rescheduling details" };
  const validationError = validateBooking({
    clinicianId: "existing",
    title: "Appointment",
    date: data.date,
    time: data.time,
    type: "in_person",
    requestId: data.requestId,
  });
  if (validationError) return { error: validationError };
  if (typeof data.reason !== "string" || !data.reason.trim() || data.reason.trim().length > 500) {
    return { error: "Provide a rescheduling reason of no more than 500 characters" };
  }
  if (!(await hasCompletedPatientProfile(session.user))) {
    return { error: "Complete your patient profile before rescheduling." };
  }
  try {
    await assertPatientConsent(session.user, await getRequestConsentLocale());
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Patient consent is required." };
  }

  let transactionResult;
  try {
    transactionResult = await db.transaction(async (tx) => {
    const [existingRequest] = await tx
      .select({ id: appointments.id })
      .from(appointments)
      .where(and(
        eq(appointments.patientId, session.user.id),
        eq(appointments.bookingRequestId, data.requestId),
      ))
      .limit(1);
    if (existingRequest) {
      const [replacement] = await tx
        .select({ rescheduledFromId: appointments.rescheduledFromId })
        .from(appointments)
        .where(eq(appointments.id, existingRequest.id))
        .limit(1);
      return replacement?.rescheduledFromId === appointmentId
        ? { appointmentId: existingRequest.id, created: false, clinicianId: "" }
        : { error: "This request identifier has already been used" as const };
    }

    const [original] = await tx
      .select()
      .from(appointments)
      .where(and(eq(appointments.id, appointmentId), eq(appointments.patientId, session.user.id)))
      .for("update")
      .limit(1);
    if (!original) return { error: "Appointment not found" as const };
    const [racedRequest] = await tx
      .select({ id: appointments.id, rescheduledFromId: appointments.rescheduledFromId })
      .from(appointments)
      .where(and(
        eq(appointments.patientId, session.user.id),
        eq(appointments.bookingRequestId, data.requestId),
      ))
      .limit(1);
    if (racedRequest) {
      return racedRequest.rescheduledFromId === original.id
        ? { appointmentId: racedRequest.id, created: false, clinicianId: "" }
        : { error: "This request identifier has already been used" as const };
    }
    if (original.status !== "scheduled" && original.status !== "confirmed") {
      return { error: "Only scheduled or confirmed appointments can be rescheduled" as const };
    }
    const cancellationError = appointmentTransitionError(
      original.status,
      "cancelled",
      "patient",
      data.reason,
      original.date,
      original.time,
    );
    if (cancellationError) return { error: cancellationError };
    const [clinician] = await tx
      .select({ id: user.id })
      .from(user)
      .where(and(eq(user.id, original.clinicianId), eq(user.role, "clinician"), eq(user.clinicianStatus, "APPROVED")))
      .limit(1);
    if (!clinician) return { error: "Clinician is not available" as const };

    const now = new Date();
    const replacementId = crypto.randomUUID();
    const [replacement] = await tx.insert(appointments).values({
      id: replacementId,
      bookingRequestId: data.requestId,
      patientId: original.patientId,
      clinicianId: original.clinicianId,
      title: original.title,
      description: original.description,
      date: data.date,
      time: data.time || null,
      duration: original.duration,
      type: original.type,
      status: "scheduled",
      rescheduledFromId: original.id,
      createdAt: now,
      updatedAt: now,
    }).onConflictDoNothing({ target: appointments.bookingRequestId }).returning({ id: appointments.id });
    if (!replacement) {
      const [existing] = await tx
        .select({ id: appointments.id, rescheduledFromId: appointments.rescheduledFromId })
        .from(appointments)
        .where(and(
          eq(appointments.patientId, session.user.id),
          eq(appointments.bookingRequestId, data.requestId),
        ))
        .limit(1);
      return existing?.rescheduledFromId === original.id
        ? { appointmentId: existing.id, created: false, clinicianId: "" }
        : { error: "Could not save the replacement appointment" as const };
    }
    const [cancelled] = await tx
      .update(appointments)
      .set({
        status: "cancelled",
        cancelledAt: now,
        cancellationReason: `Rescheduled: ${data.reason.trim()}`,
        rescheduledToId: replacementId,
        updatedAt: now,
      })
      .where(and(
        eq(appointments.id, original.id),
        eq(appointments.patientId, session.user.id),
        eq(appointments.status, original.status),
      ))
      .returning({ id: appointments.id });
    if (!cancelled) throw new AppointmentTransactionAbort("Appointment has already changed. Refresh and try again.");

    await tx.insert(appointmentStatusHistory).values([
      {
        id: crypto.randomUUID(),
        appointmentId: original.id,
        previousStatus: original.status,
        newStatus: "cancelled",
        changedBy: session.user.id,
        reason: `Rescheduled to appointment ${replacementId}: ${data.reason.trim()}`,
        createdAt: now,
      },
      {
        id: crypto.randomUUID(),
        appointmentId: replacementId,
        previousStatus: null,
        newStatus: "scheduled",
        changedBy: session.user.id,
        reason: `Replacement for appointment ${original.id}`,
        createdAt: now,
      },
    ]);
    await tx.insert(notifications).values([
      {
        id: crypto.randomUUID(),
        userId: session.user.id,
        type: "appointment_rescheduled",
        title: "Appointment rescheduled",
        body: "Your original appointment was preserved and a replacement is awaiting confirmation.",
        link: `${patientAppointmentsPath}/${replacementId}`,
        createdAt: now,
      },
      {
        id: crypto.randomUUID(),
        userId: clinician.id,
        type: "appointment_rescheduled",
        title: "Appointment rescheduled",
        body: "A patient rescheduled an appointment. Review the replacement in your schedule.",
        link: `${clinicianSchedulePath}/${replacementId}`,
        createdAt: now,
      },
    ]);
    return { appointmentId: replacementId, created: true, clinicianId: clinician.id };
    });
  } catch (error) {
    if (error instanceof AppointmentTransactionAbort) return { error: error.message };
    throw error;
  }

  if ("error" in transactionResult) return { error: transactionResult.error };
  const appointment = await getAppointmentCard(transactionResult.appointmentId, session.user.id);
  if (!appointment) return { error: "Replacement appointment could not be loaded. Refresh your appointments." };
  if (transactionResult.created) {
    const [clinician] = await db
      .select({ name: user.name, email: user.email })
      .from(user)
      .where(eq(user.id, transactionResult.clinicianId))
      .limit(1);
    const date = `${appointment.date}${appointment.time ? ` at ${appointment.time.slice(0, 5)} (EAT)` : ""}`;
    const notifications = [
      notifyByEmail({
        email: session.user.email,
        name: session.user.name,
        subject: "Appointment rescheduled",
        update: "An appointment has been rescheduled",
        date,
        url: `${patientAppointmentsPath}/${appointment.id}`,
      }),
    ];
    if (clinician) notifications.push(notifyByEmail({
      email: clinician.email,
      name: clinician.name,
      subject: "Appointment rescheduled",
      update: "An appointment has been rescheduled",
      date,
      url: `${clinicianSchedulePath}/${appointment.id}`,
    }));
    await Promise.all(notifications);
  }
  revalidatePath(patientAppointmentsPath);
  revalidatePath(clinicianSchedulePath);
  return { appointment, originalAppointmentId: appointment.rescheduledFromId };
}

export async function updateAppointmentStatus(
  appointmentId: string,
  nextStatus: string,
  reason?: string,
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return { error: "Not authenticated" };
  if (session.user.role !== "patient" && session.user.role !== "clinician") {
    return { error: "Appointment access required" };
  }
  const actorRole = session.user.role === "patient" ? "patient" : "clinician";
  if (!isUuid(appointmentId)) return { error: "Invalid appointment" };
  if (session.user.role === "clinician" && getClinicianStatus(session.user) !== "APPROVED") {
    return { error: "Approved clinician access required" };
  }

  const outcome = await db.transaction(async (tx) => {
    const [appointment] = await tx
      .select()
      .from(appointments)
      .where(and(
        eq(appointments.id, appointmentId),
        actorRole === "patient"
          ? eq(appointments.patientId, session.user.id)
          : eq(appointments.clinicianId, session.user.id),
      ))
      .for("update")
      .limit(1);
    if (!appointment) return { error: "Appointment not found" as const };
    if (
      actorRole === "clinician" &&
      !canClinicianManageAppointment(session.user.id, appointment.clinicianId)
    ) {
      return { error: "Appointment not found" as const };
    }

    const validationError = appointmentTransitionError(
      appointment.status,
      nextStatus,
      actorRole,
      reason,
      appointment.date,
      appointment.time,
    );
    if (validationError) return { error: validationError };

    const now = new Date();
    const updated = await tx
      .update(appointments)
      .set({
        status: nextStatus,
        confirmedAt: nextStatus === "confirmed" ? now : appointment.confirmedAt,
        completedAt: nextStatus === "completed" ? now : appointment.completedAt,
        cancelledAt: nextStatus === "cancelled" ? now : appointment.cancelledAt,
        cancellationReason: nextStatus === "cancelled" ? reason?.trim() ?? null : appointment.cancellationReason,
        noShowAt: nextStatus === "no_show" ? now : appointment.noShowAt,
        updatedAt: now,
      })
      .where(and(eq(appointments.id, appointmentId), eq(appointments.status, appointment.status)))
      .returning({ id: appointments.id });
    if (updated.length === 0) return { error: "Appointment has already changed. Refresh and try again" as const };

    await tx.insert(appointmentStatusHistory).values({
      id: crypto.randomUUID(),
      appointmentId,
      previousStatus: appointment.status,
      newStatus: nextStatus,
      changedBy: session.user.id,
      reason: reason?.trim() || null,
      createdAt: now,
    });
    const recipientId = session.user.role === "patient" ? appointment.clinicianId : appointment.patientId;
    const recipientRole = session.user.role === "patient" ? "clinician" : "patient";
    const detailsPath = recipientRole === "patient" ? patientAppointmentsPath : clinicianSchedulePath;
    const statusLabel = nextStatus === "no_show" ? "no-show" : nextStatus;
    await tx.insert(notifications).values({
      id: crypto.randomUUID(),
      userId: recipientId,
      type: `appointment_${nextStatus}`,
      title: `Appointment ${statusLabel}`,
      body: `An appointment was ${statusLabel}.`,
      link: `${detailsPath}/${appointmentId}`,
      createdAt: now,
    });
    return {
      id: appointmentId,
      previousStatus: appointment.status,
      status: nextStatus,
      recipientId,
      date: appointment.date,
      time: appointment.time,
    };
  });

  if ("error" in outcome) return { error: outcome.error };
  const [recipient] = await db
    .select({ name: user.name, email: user.email })
    .from(user)
    .where(eq(user.id, outcome.recipientId))
    .limit(1);
  if (recipient) {
    const statusLabel = outcome.status === "no_show" ? "no-show" : outcome.status;
    const recipientPath = session.user.role === "patient" ? clinicianSchedulePath : patientAppointmentsPath;
    await notifyByEmail({
      email: recipient.email,
      name: recipient.name,
      subject: `Appointment ${statusLabel}`,
      update: `An appointment has been ${statusLabel}`,
      date: `${outcome.date}${outcome.time ? ` at ${outcome.time.slice(0, 5)} (EAT)` : ""}`,
      url: `${recipientPath}/${outcome.id}`,
    });
  }
  revalidatePath(patientAppointmentsPath);
  revalidatePath(clinicianSchedulePath);
  revalidatePath(`${patientAppointmentsPath}/${appointmentId}`);
  revalidatePath(`${clinicianSchedulePath}/${appointmentId}`);
  return { success: true, status: outcome.status as AppointmentStatus, previousStatus: outcome.previousStatus };
}

export async function getAppointmentDetails(appointmentId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return { error: "Not authenticated" };
  if (!isUuid(appointmentId)) return { error: "Appointment not found" };
  if (session.user.role !== "patient" && session.user.role !== "clinician") {
    return { error: "Appointment not found" };
  }
  if (session.user.role === "clinician" && getClinicianStatus(session.user) !== "APPROVED") {
    return { error: "Approved clinician access required" };
  }

  const patient = alias(user, "appointment_patient");
  const clinician = alias(user, "appointment_clinician");
  const [appointment] = await db
    .select({
      id: appointments.id,
      patientId: appointments.patientId,
      clinicianId: appointments.clinicianId,
      title: appointments.title,
      date: appointments.date,
      time: appointments.time,
      duration: appointments.duration,
      type: appointments.type,
      status: appointments.status,
      createdAt: appointments.createdAt,
      confirmedAt: appointments.confirmedAt,
      completedAt: appointments.completedAt,
      cancelledAt: appointments.cancelledAt,
      cancellationReason: appointments.cancellationReason,
      noShowAt: appointments.noShowAt,
      rescheduledFromId: appointments.rescheduledFromId,
      rescheduledToId: appointments.rescheduledToId,
      patientName: patient.name,
      clinicianName: clinician.name,
      clinicianSpecialization: clinicianProfiles.specialization,
      clinicianQualifications: clinicianProfiles.qualifications,
    })
    .from(appointments)
    .innerJoin(patient, eq(appointments.patientId, patient.id))
    .innerJoin(clinician, eq(appointments.clinicianId, clinician.id))
    .leftJoin(clinicianProfiles, eq(clinicianProfiles.userId, clinician.id))
    .where(and(
      eq(appointments.id, appointmentId),
      session.user.role === "patient"
        ? eq(appointments.patientId, session.user.id)
        : eq(appointments.clinicianId, session.user.id),
    ))
    .limit(1);
  if (!appointment) return { error: "Appointment not found" };

  const historyActor = alias(user, "appointment_history_actor");
  const history = await db
    .select({
      id: appointmentStatusHistory.id,
      previousStatus: appointmentStatusHistory.previousStatus,
      newStatus: appointmentStatusHistory.newStatus,
      reason: appointmentStatusHistory.reason,
      createdAt: appointmentStatusHistory.createdAt,
      changedByName: historyActor.name,
    })
    .from(appointmentStatusHistory)
    .innerJoin(historyActor, eq(appointmentStatusHistory.changedBy, historyActor.id))
    .where(eq(appointmentStatusHistory.appointmentId, appointmentId))
    .orderBy(asc(appointmentStatusHistory.createdAt));
  return { appointment, history, role: session.user.role };
}

export async function getAvailableClinicians() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id || session.user.role !== "patient") return [];
  if (!(await hasCompletedPatientProfile(session.user))) return [];
  try {
    await assertPatientConsent(session.user, await getRequestConsentLocale());
  } catch {
    return [];
  }
  return db
    .select({ id: user.id, name: user.name, specialization: clinicianProfiles.specialization })
    .from(user)
    .innerJoin(clinicianProfiles, eq(clinicianProfiles.userId, user.id))
    .where(and(
      eq(user.role, "clinician"),
      eq(user.clinicianStatus, "APPROVED"),
      eq(clinicianProfiles.isAcceptingPatients, true),
    ));
}
