import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { patientProfiles } from "@/db/schema";
import { getDashboardPath } from "@/lib/clinician-status";
import { isPatientProfileComplete } from "@/lib/patient-profile.mjs";
import { localizedPath } from "@/lib/locale-path.mjs";
import { PatientProfileForm } from "@/components/auth/PatientProfileForm";

export default async function CompleteProfilePage({
  params,
}: {
  params: { locale: string };
}) {
  const locale = params.locale;
  const session = await auth.api.getSession({ headers: await headers() });
  const currentUser = session?.user;

  if (!currentUser) {
    redirect(
      localizedPath(locale, `/login?redirect=${encodeURIComponent("/complete-profile")}`),
    );
  }

  if (currentUser.role !== "patient") {
    redirect(localizedPath(locale, getDashboardPath(currentUser as any)));
  }

  if (!currentUser.emailVerified) {
    redirect(
      localizedPath(
        locale,
        `/login?verification=required&redirect=${encodeURIComponent("/complete-profile")}`,
      ),
    );
  }

  const rows = await db
    .select()
    .from(patientProfiles)
    .where(eq(patientProfiles.userId, currentUser.id))
    .limit(1);
  const profile = rows[0];

  if (profile && isPatientProfileComplete(profile)) {
    redirect(localizedPath(locale, "/dashboard/patient"));
  }

  return (
    <PatientProfileForm
      email={currentUser.email}
      locale={locale}
      initialProfile={profile ? {
        phoneNumber: profile.phoneNumber,
        county: profile.county,
        dateOfBirth: profile.dateOfBirth,
        gender: profile.gender,
      } : null}
    />
  );
}
