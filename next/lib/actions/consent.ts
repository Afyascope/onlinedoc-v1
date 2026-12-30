"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { hasCompletedPatientProfile } from "@/lib/patient-profile-server";
import {
  recordConsentAcceptance,
  setOptionalConsent,
} from "@/lib/consent/server";
import type {
  ConsentActionResult,
  OptionalConsentActionResult,
} from "@/lib/consent/types";

export async function acceptPatientConsent(input: {
  documentId: string;
  version: string;
  locale: string;
}): Promise<ConsentActionResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return { success: false, code: "UNAUTHENTICATED", error: "Sign in required." };
  }
  if (session.user.role !== "patient") {
    return { success: false, code: "FORBIDDEN", error: "Patient access required." };
  }
  if (!(await hasCompletedPatientProfile(session.user))) {
    return {
      success: false,
      code: "PROFILE_INCOMPLETE",
      error: "Complete your patient profile first.",
    };
  }
  if (
    !input ||
    typeof input.documentId !== "string" ||
    typeof input.version !== "string" ||
    typeof input.locale !== "string"
  ) {
    return { success: false, code: "INVALID_INPUT", error: "Invalid consent request." };
  }

  const result = await recordConsentAcceptance({
    user: session.user,
    locale: input.locale,
    documentId: input.documentId,
    version: input.version,
  });

  if (result.success) {
    revalidatePath(`/${input.locale}/dashboard/patient`, "layout");
  }
  return result;
}

export async function setPatientOptionalConsent(input: {
  permission: string;
  granted: boolean;
  locale?: string;
}): Promise<OptionalConsentActionResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return { success: false, code: "UNAUTHENTICATED", error: "Sign in required." };
  }
  if (session.user.role !== "patient") {
    return { success: false, code: "FORBIDDEN", error: "Patient access required." };
  }
  if (!(await hasCompletedPatientProfile(session.user))) {
    return {
      success: false,
      code: "PROFILE_INCOMPLETE",
      error: "Complete your patient profile first.",
    };
  }
  if (!input || typeof input.permission !== "string" || typeof input.granted !== "boolean") {
    return { success: false, code: "INVALID_INPUT", error: "Invalid optional permission." };
  }

  const result = await setOptionalConsent({
    user: session.user,
    permission: input.permission,
    granted: input.granted,
  });

  if (result.success) {
    const locale = input.locale === "sw" ? "sw" : "en";
    revalidatePath(`/${locale}/dashboard/patient/consent`);
  }
  return result;
}
