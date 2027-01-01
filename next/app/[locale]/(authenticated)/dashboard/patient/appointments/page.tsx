import { auth } from "@/lib/auth";
import { db } from "@/db";
import { appointments, clinicianProfiles, user } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { headers } from "next/headers";
import { PatientAppointmentsClient } from "./client";
import { nairobiDateKey } from "@/lib/appointment-workflow";

export default async function AppointmentsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  const userId = session?.user?.id;
  const clinician = alias(user, "appointment_clinician");

  const list = userId
    ? await db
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
      .where(eq(appointments.patientId, userId))
      .orderBy(asc(appointments.date), asc(appointments.time))
    : [];

  return <PatientAppointmentsClient appointments={list} today={nairobiDateKey()} />;
}
