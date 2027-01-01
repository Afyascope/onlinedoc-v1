import { timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";
import { cleanupOrphanedPatientUploads } from "@/lib/patient-files/cleanup";

export async function POST(request: Request) {
  const expectedSecret = process.env.PATIENT_UPLOAD_CLEANUP_SECRET;
  if (!expectedSecret) {
    return NextResponse.json({ error: "Cleanup is not configured" }, { status: 503 });
  }

  const authorization = request.headers.get("authorization") ?? "";
  const suppliedSecret = authorization.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  const expected = Buffer.from(expectedSecret);
  const supplied = Buffer.from(suppliedSecret);
  if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await cleanupOrphanedPatientUploads();
    if (result.failedCount > 0) {
      return NextResponse.json({ ...result, error: "Some patient files could not be cleaned" }, { status: 500 });
    }
    return NextResponse.json(result);
  } catch {
    console.error("Patient file cleanup failed");
    return NextResponse.json({ error: "Patient file cleanup failed" }, { status: 500 });
  }
}
