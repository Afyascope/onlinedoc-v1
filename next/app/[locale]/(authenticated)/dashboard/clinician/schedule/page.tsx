import { db } from "@/db";
import { appointments } from "@/db/schema";
import { user } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { ClinicianScheduleClient } from "./client";
import { requireApprovedClinician } from "@/lib/clinician-access";
import { nairobiDateKey } from "@/lib/appointment-workflow";

export default async function SchedulePage() {
  const session = await requireApprovedClinician();
  const patient = alias(user, "appointment_patient");

  const list = await db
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
      patientName: patient.name,
    })
    .from(appointments)
    .innerJoin(patient, eq(appointments.patientId, patient.id))
    .where(eq(appointments.clinicianId, session.user.id))
    .orderBy(asc(appointments.date), asc(appointments.time));

  return <ClinicianScheduleClient appointments={list} today={nairobiDateKey()} />;
}
