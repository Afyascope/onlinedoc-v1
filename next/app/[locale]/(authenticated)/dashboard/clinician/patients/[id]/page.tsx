import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { appointments, patientProfiles, user } from "@/db/schema";
import { requireApprovedClinician } from "@/lib/clinician-access";
import { ActivityCard } from "@/components/dashboard/ActivityCard";
import { DashboardHeader } from "@/components/dashboard/Header";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export default async function ClinicianPatientProfilePage({ params }: { params: { id: string } }) {
  const session = await requireApprovedClinician();
  const [assignment] = await db
    .select({ id: appointments.id })
    .from(appointments)
    .where(and(
      eq(appointments.patientId, params.id),
      eq(appointments.clinicianId, session.user.id),
    ))
    .limit(1);
  if (!assignment) notFound();

  const [patient] = await db
    .select({
      name: user.name,
      phoneNumber: patientProfiles.phoneNumber,
      county: patientProfiles.county,
      dateOfBirth: patientProfiles.dateOfBirth,
      gender: patientProfiles.gender,
    })
    .from(user)
    .leftJoin(patientProfiles, eq(patientProfiles.userId, user.id))
    .where(and(eq(user.id, params.id), eq(user.role, "patient")))
    .limit(1);
  if (!patient) notFound();

  return (
    <>
      <DashboardHeader title="Patient profile" description="Profile information for a patient assigned to you" />
      <DashboardShell>
        <ActivityCard title={patient.name}>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-neutral-500">Date of birth</dt>
              <dd className="mt-1 text-primary">{patient.dateOfBirth || "Not provided"}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Gender</dt>
              <dd className="mt-1 text-primary">{patient.gender || "Not provided"}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">Phone number</dt>
              <dd className="mt-1 text-primary">{patient.phoneNumber || "Not provided"}</dd>
            </div>
            <div>
              <dt className="text-xs text-neutral-500">County</dt>
              <dd className="mt-1 text-primary">{patient.county || "Not provided"}</dd>
            </div>
          </dl>
        </ActivityCard>
      </DashboardShell>
    </>
  );
}
