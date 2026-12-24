import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { patientProfiles } from "@/db/schema";
import { getDashboardPath } from "@/lib/clinician-status";
import { isPatientProfileComplete } from "@/lib/patient-profile.mjs";
import { localizedPath } from "@/lib/locale-path.mjs";

export default async function PatientDashboardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { locale: string };
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  const currentUser = session?.user;

  if (!currentUser) {
    redirect(
      localizedPath(
        params.locale,
        `/login?redirect=${encodeURIComponent("/dashboard/patient")}`,
      ),
    );
  }

  if (currentUser.role !== "patient") {
    redirect(localizedPath(params.locale, getDashboardPath(currentUser as any)));
  }

  if (!currentUser.emailVerified) {
    redirect(
      localizedPath(
        params.locale,
        `/login?verification=required&redirect=${encodeURIComponent("/dashboard/patient")}`,
      ),
    );
  }

  const rows = await db
    .select()
    .from(patientProfiles)
    .where(eq(patientProfiles.userId, currentUser.id))
    .limit(1);

  if (!isPatientProfileComplete(rows[0])) {
    redirect(localizedPath(params.locale, "/complete-profile"));
  }

  return children;
}
