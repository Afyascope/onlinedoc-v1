import { loadEnvConfig } from "@next/env";
import {
  checkPatientFileStorageAccess,
  patientFileStorageConfigured,
} from "@/lib/storage/patient-files";

const PATIENT_FILE_BUCKET = "onlinedoc-patient-files";

async function main(): Promise<void> {
  loadEnvConfig(process.cwd());

  const endpointValue = process.env.R2_ENDPOINT;
  const bucket = process.env.PATIENT_R2_BUCKET;
  const credentialPlaceholders = [
    process.env.PATIENT_R2_ACCESS_KEY_ID,
    process.env.PATIENT_R2_SECRET_ACCESS_KEY,
  ];
  let endpointIsValid = false;

  if (endpointValue) {
    try {
      const endpoint = new URL(endpointValue);
      endpointIsValid =
        endpoint.protocol === "https:" &&
        endpoint.hostname.endsWith(".r2.cloudflarestorage.com") &&
        endpoint.pathname === "/";
    } catch {
      endpointIsValid = false;
    }
  }

  if (bucket !== PATIENT_FILE_BUCKET) {
    console.error("Refusing storage check: PATIENT_R2_BUCKET must name the dedicated patient-file bucket.");
    process.exitCode = 1;
  } else if (
    !endpointIsValid ||
    endpointValue?.includes("your-account-id") ||
    credentialPlaceholders.some((value) => !value || value.startsWith("replace-with")) ||
    !patientFileStorageConfigured()
  ) {
    console.error(
      "Patient-file storage configuration is incomplete or the R2 endpoint is invalid. Check R2_ENDPOINT and the PATIENT_R2_* credentials.",
    );
    process.exitCode = 1;
  } else {
    try {
      await checkPatientFileStorageAccess();
      console.log("Private patient-file bucket access verified with HeadBucket; no objects were read or written.");
    } catch {
      console.error(
        "Patient-file bucket access check failed. Verify the endpoint, bucket, and bucket-scoped token permissions.",
      );
      process.exitCode = 1;
    }
  }
}

void main().catch(() => {
  console.error("Patient-file storage connectivity check failed.");
  process.exitCode = 1;
});
