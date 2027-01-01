import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { getMyMedicalHistory } from "@/lib/actions/medical-history";
import { generatePatientMedicalHistoryPdf } from "@/lib/catalogue/documents/medical-history-pdf";
import { hasCompletedPatientProfile } from "@/lib/patient-profile-server";
import { assertPatientConsent, resolveConsentLocaleFromRequest } from "@/lib/consent/server";

const privateNoStoreHeaders = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
};

const privatePdfHeaders = {
  ...privateNoStoreHeaders,
  "Content-Type": "application/pdf",
  "Content-Disposition": 'attachment; filename="patient-medical-history.pdf"',
};

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401, headers: privateNoStoreHeaders });
  }
  if (session.user.role !== "patient") {
    return NextResponse.json({ error: "Patient access required" }, { status: 403, headers: privateNoStoreHeaders });
  }
  if (!(await hasCompletedPatientProfile(session.user))) {
    return NextResponse.json({ error: "Complete your patient profile to access medical history" }, {
      status: 403,
      headers: privateNoStoreHeaders,
    });
  }
  try {
    await assertPatientConsent(session.user, resolveConsentLocaleFromRequest(request));
  } catch {
    return NextResponse.json({ error: "Patient consent is required" }, {
      status: 403,
      headers: privateNoStoreHeaders,
    });
  }

  try {
    const record = await getMyMedicalHistory();
    if (!record) {
        return NextResponse.json({ error: "Medical history not found" }, { status: 404, headers: privateNoStoreHeaders });
    }
    const pdf = await generatePatientMedicalHistoryPdf({
      patientId: session.user.id,
      patientName: session.user.name,
      patientEmail: session.user.email,
      record,
    });
    return new Response(pdf, { status: 200, headers: privatePdfHeaders });
  } catch {
    return NextResponse.json(
      { error: "Unable to generate the medical history PDF. Please try again." },
      { status: 500, headers: privateNoStoreHeaders },
    );
  }
}
