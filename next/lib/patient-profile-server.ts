import { eq } from "drizzle-orm";
import { db } from "@/db";
import { patientProfiles } from "@/db/schema";
import { isPatientProfileComplete } from "@/lib/patient-profile.mjs";

type ProfileSubject = {
  id: string;
  role?: string | null;
  emailVerified?: boolean | null;
};

export async function hasCompletedPatientProfile(user: ProfileSubject) {
  if (user.role !== "patient") return true;
  if (!user.emailVerified) return false;

  const rows = await db
    .select()
    .from(patientProfiles)
    .where(eq(patientProfiles.userId, user.id))
    .limit(1);

  return isPatientProfileComplete(rows[0]);
}
