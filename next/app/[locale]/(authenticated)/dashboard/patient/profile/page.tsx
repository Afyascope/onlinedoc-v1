import { auth } from "@/lib/auth";
import { db } from "@/db";
import { patientProfiles } from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { AGE_UNAVAILABLE, formatAge } from "@/lib/patient-age.mjs";
import { todayDateString } from "@/lib/patient-profile.mjs";
import { PatientProfileClient } from "./client";

export default async function ProfilePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  const user = session?.user;
  const today = todayDateString();

  let patientProfile: {
    phoneNumber: string;
    county: string;
    dateOfBirth: string;
    gender: string;
  } | null = null;

  if (user?.role === "patient") {
    const [row] = await db
      .select({
        phoneNumber: patientProfiles.phoneNumber,
        county: patientProfiles.county,
        dateOfBirth: patientProfiles.dateOfBirth,
        gender: patientProfiles.gender,
      })
      .from(patientProfiles)
      .where(eq(patientProfiles.userId, user.id))
      .limit(1);
    patientProfile = row ?? null;
  }

  const ageLabel = patientProfile
    ? formatAge(patientProfile.dateOfBirth, today)
    : AGE_UNAVAILABLE;

  return (
    <PatientProfileClient
      user={
        user
          ? {
              id: user.id,
              name: user.name,
              email: user.email,
              role: user.role,
              emailVerified: user.emailVerified,
            }
          : null
      }
      initialProfile={patientProfile}
      initialAgeLabel={ageLabel}
      today={today}
    />
  );
}
