"use server";

import { auth } from "@/lib/auth";
import { db } from "@/db";
import { user, patientProfiles } from "@/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import {
  DEFAULT_PHONE_DIAL_CODE,
  isPatientProfileComplete,
  normalizeCounty,
  normalizeGender,
  normalizePhoneNumber,
  todayDateString,
  validateDateOfBirth,
} from "@/lib/patient-profile.mjs";
import { formatAge } from "@/lib/patient-age.mjs";

export async function updateProfileName(name: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return { error: "Not authenticated" };

  await db
    .update(user)
    .set({ name, updatedAt: new Date() })
    .where(eq(user.id, session.user.id));

  revalidatePath("/dashboard/clinician/profile");
  return { success: true };
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return { error: "Not authenticated" };

  try {
    await auth.api.changePassword({
      body: { currentPassword, newPassword },
      headers: await headers(),
    });
    return { success: true };
  } catch (e: any) {
    return { error: e?.message || "Failed to change password" };
  }
}

export interface PatientProfileInput {
  phoneCountryCode?: string;
  phoneNumber: string;
  county: string;
  dateOfBirth: string;
  gender: string;
}

export async function getPatientProfileStatus() {
  const session = await auth.api.getSession({ headers: await headers() });
  const currentUser = session?.user;
  if (!currentUser?.id) {
    return { authenticated: false, emailVerified: false, profileComplete: false };
  }

  const emailVerified = Boolean(currentUser.emailVerified);
  if (currentUser.role !== "patient") {
    return { authenticated: true, emailVerified, profileComplete: true };
  }

  try {
    const rows = await db
      .select()
      .from(patientProfiles)
      .where(eq(patientProfiles.userId, currentUser.id))
      .limit(1);
    const profileComplete = emailVerified && isPatientProfileComplete(rows[0]);
    return { authenticated: true, emailVerified, profileComplete };
  } catch {
    return { authenticated: true, emailVerified, profileComplete: false };
  }
}

export async function savePatientProfile(input: PatientProfileInput) {
  const session = await auth.api.getSession({ headers: await headers() });
  const currentUser = session?.user;
  if (!currentUser?.id) return { error: "Not authenticated" };
  if (currentUser.role !== "patient") return { error: "Patient access required" };
  if (!currentUser.emailVerified) {
    return { error: "Verify your email address before completing your profile." };
  }

  const fieldErrors: Partial<Record<"phoneNumber" | "county" | "dateOfBirth" | "gender", string>> = {};

  const dialCode = input.phoneCountryCode || DEFAULT_PHONE_DIAL_CODE;
  const phoneNumber = normalizePhoneNumber(dialCode, input.phoneNumber || "");
  if (!phoneNumber) fieldErrors.phoneNumber = "Enter a valid phone number";

  const county = normalizeCounty(input.county);
  if (!county) fieldErrors.county = "Select your county";

  const dateOfBirthError = validateDateOfBirth(input.dateOfBirth || "");
  if (dateOfBirthError) fieldErrors.dateOfBirth = dateOfBirthError;
  const dateOfBirth = typeof input.dateOfBirth === "string" ? input.dateOfBirth.trim() : "";

  const gender = normalizeGender(input.gender);
  if (!gender) fieldErrors.gender = "Select an option";

  if (Object.keys(fieldErrors).length > 0) {
    return { error: "Please correct the highlighted fields.", fieldErrors };
  }

  const now = new Date();
  try {
    await db
      .insert(patientProfiles)
      .values({
        userId: currentUser.id,
        phoneNumber: phoneNumber as string,
        county: county as string,
        dateOfBirth,
        gender: gender as string,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: patientProfiles.userId,
        set: {
          phoneNumber: phoneNumber as string,
          county: county as string,
          dateOfBirth,
          gender: gender as string,
          updatedAt: now,
        },
      });
  } catch {
    return { error: "Unable to save your profile right now. Please try again." };
  }

  revalidatePath("/dashboard/patient");
  revalidatePath("/dashboard/patient/profile");
  revalidatePath("/complete-profile");
  return {
    success: true,
    profile: {
      phoneNumber: phoneNumber as string,
      county: county as string,
      dateOfBirth,
      gender: gender as string,
    },
    ageLabel: formatAge(dateOfBirth, todayDateString(now)),
  };
}
