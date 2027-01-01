import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { hasCompletedPatientProfile } from "@/lib/patient-profile-server";
import { assertPatientConsent, resolveConsentLocaleFromRequest } from "@/lib/consent/server";
import { headers } from "next/headers";

export async function requirePatientUploadAccess(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return { response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  if (session.user.role !== "patient") {
    return { response: NextResponse.json({ error: "Patient access required" }, { status: 403 }) };
  }
  if (!(await hasCompletedPatientProfile(session.user))) {
    return { response: NextResponse.json({ error: "Complete your patient profile to manage files" }, { status: 403 }) };
  }
  try {
    await assertPatientConsent(session.user, resolveConsentLocaleFromRequest(request));
  } catch (error) {
    return {
      response: NextResponse.json(
        {
          error:
            error instanceof Error
              ? error.message
              : "Accept the Patient Consent and Agreement to manage files",
        },
        { status: 403 },
      ),
    };
  }

  return { user: session.user };
}
