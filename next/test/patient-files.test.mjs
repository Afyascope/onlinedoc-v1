import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  canAccessConsultationFile,
  selectOrphanedPatientObjects,
  validatePatientFile,
} from "../lib/patient-files/policy.mjs";
import * as patientFilePolicy from "../lib/patient-files/policy.mjs";

const root = new URL("../", import.meta.url);
const source = (path) => readFile(new URL(path, root), "utf8");

test("patient-file validation requires matching MIME, signature, and bounded size", () => {
  assert.deepEqual(validatePatientFile("application/pdf", Buffer.from("%PDF-1.7"), 8), {
    extension: "pdf",
    contentType: "application/pdf",
  });
  assert.equal(validatePatientFile("image/png", Buffer.from("%PDF-1.7"), 8), null);
  assert.equal(validatePatientFile("text/html", Buffer.from("<script>"), 8), null);
  assert.equal(validatePatientFile("application/pdf", Buffer.from("%PDF-1.7"), 10 * 1024 * 1024 + 1), null);
});

test("direct-upload intent validation accepts only supported MIME types and bounded sizes", () => {
  const validateIntent = patientFilePolicy.validatePatientFileIntent;
  assert.equal(typeof validateIntent, "function");
  if (typeof validateIntent !== "function") return;

  assert.deepEqual(validateIntent("application/pdf", 8), {
    extension: "pdf",
    contentType: "application/pdf",
  });
  assert.equal(validateIntent("text/html", 8), null);
  assert.equal(validateIntent("image/png", 0), null);
  assert.equal(validateIntent("image/png", 10 * 1024 * 1024 + 1), null);
});

test("consultation files are visible only to the patient owner or assigned clinician", () => {
  const consultation = { patientId: "patient-a", clinicianId: "clinician-a" };
  assert.equal(canAccessConsultationFile({ user: { id: "patient-a", role: "patient" } }, consultation), true);
  assert.equal(canAccessConsultationFile({ user: { id: "patient-b", role: "patient" } }, consultation), false);
  assert.equal(canAccessConsultationFile({ user: { id: "clinician-a", role: "clinician" } }, consultation), true);
  assert.equal(canAccessConsultationFile({ user: { id: "clinician-b", role: "clinician" } }, consultation), false);
  assert.equal(canAccessConsultationFile(null, consultation), false);
  assert.equal(canAccessConsultationFile({ user: { id: "admin", role: "admin" } }, consultation), false);
});

test("orphan cleanup selects only old, unreferenced patient-document objects", () => {
  const cutoff = new Date("2026-01-02T00:00:00Z");
  const objects = [
    { key: "patient-files/11111111-1111-4111-8111-111111111111.pdf", lastModified: new Date("2026-01-01T00:00:00Z") },
    { key: "patient-files/22222222-2222-4222-8222-222222222222.png", lastModified: new Date("2026-01-01T00:00:00Z") },
    { key: "patient-files/33333333-3333-4333-8333-333333333333.jpg", lastModified: new Date("2026-01-03T00:00:00Z") },
    { key: "products/44444444-4444-4444-8444-444444444444.pdf", lastModified: new Date("2026-01-01T00:00:00Z") },
    { key: "patient-files/../outside.pdf", lastModified: new Date("2026-01-01T00:00:00Z") },
  ];
  const referenced = new Set([objects[1].key]);
  assert.deepEqual(selectOrphanedPatientObjects(objects, referenced, cutoff), [objects[0]]);
});

test("unauthenticated uploads are denied before reaching patient storage", async () => {
  const route = await source("app/api/upload/route.ts");
  const authorization = await source("lib/patient-files/authorize-patient.ts");
  assert.doesNotMatch(route, /public[\\/]uploads|writeFile|mkdir/);
  assert.match(route, /requirePatientUploadAccess/);
  assert.match(authorization, /auth\.api\.getSession/);
  assert.match(authorization, /status:\s*401/);
  assert.ok(authorization.indexOf("auth.api.getSession") < authorization.indexOf("return { user: session.user }"));
});

test("uploads without mandatory consent are rejected", async () => {
  const route = await source("app/api/upload/route.ts");
  const authorization = await source("lib/patient-files/authorize-patient.ts");
  const directUpload = await source("lib/patient-files/direct-upload.mjs");
  assert.match(authorization, /assertPatientConsent/);
  assert.match(authorization, /catch \(error\)/);
  assert.match(authorization, /status:\s*403/);
  assert.match(route, /requirePatientUploadAccess/);
  assert.match(route, /presignPatientFileUpload/);
  assert.match(directUpload, /validatePatientFileIntent/);
});

test("uploads return an opaque ID instead of a public URL or client filename", async () => {
  const route = await source("app/api/upload/route.ts");
  assert.match(route, /uploadId/);
  assert.doesNotMatch(route, /fileUrl:\s*`?\/uploads|fileName:\s*file\.name/);
});

test("browser uploads use a bounded, short-lived R2 PUT followed by server verification", async () => {
  const route = await source("app/api/upload/route.ts");
  const completeRoute = await source("app/api/uploads/[uploadId]/route.ts");
  const uploader = await source("components/upload/FileUploader.tsx");
  const storage = await source("lib/storage/patient-files.ts");
  const directUpload = await source("lib/patient-files/direct-upload.mjs");
  assert.match(route, /createPatientUploadIntent/);
  assert.match(completeRoute, /completePatientUpload/);
  assert.match(uploader, /method:\s*"PUT"/);
  assert.match(uploader, /credentials:\s*"omit"/);
  assert.match(uploader, /method:\s*"POST"/);
  assert.doesNotMatch(uploader, /FormData/);
  assert.match(storage, /getSignedUrl/);
  assert.match(storage, /ContentLength:\s*size/);
  assert.match(storage, /signableHeaders:\s*new Set\(\["content-length",\s*"content-type"\]\)/);
  assert.match(storage, /expiresIn\s*!==\s*PATIENT_UPLOAD_URL_TTL_SECONDS/);
  assert.match(directUpload, /PATIENT_UPLOAD_URL_TTL_SECONDS\s*=\s*300/);
});

test("patient documents use a separate server-only R2 bucket and credential pair", async () => {
  const storage = await source("lib/storage/patient-files.ts");
  assert.match(storage, /PATIENT_R2_BUCKET/);
  assert.match(storage, /PATIENT_R2_ACCESS_KEY_ID/);
  assert.match(storage, /PATIENT_R2_SECRET_ACCESS_KEY/);
  assert.match(storage, /bucket === process\.env\.R2_BUCKET/);
  assert.match(storage, /forcePathStyle:\s*true/);
  assert.doesNotMatch(storage, /NEXT_PUBLIC_/);
});

test("patient storage connectivity probe checks only the configured private bucket", async () => {
  const storage = await source("lib/storage/patient-files.ts");
  const checkScript = await source("scripts/check-patient-file-storage.ts");
  assert.match(storage, /HeadBucketCommand/);
  assert.match(storage, /checkPatientFileStorageAccess/);
  assert.match(checkScript, /onlinedoc-patient-files/);
  assert.match(checkScript, /checkPatientFileStorageAccess\(\)/);
  assert.doesNotMatch(checkScript, /PutObjectCommand|PutObject|patient information/i);
});

test("legacy public upload paths are denied without touching stored files", async () => {
  const middleware = await source("middleware.ts");
  assert.ok(middleware.includes("pathname === '/uploads' || pathname.startsWith('/uploads/')"));
  assert.match(middleware, /status: 404/);
  assert.ok(middleware.includes("'/uploads/:path*'"));
});

test("temporary uploads are owned, expiring database records", async () => {
  const schema = await source("db/schema.ts");
  const migration = await source("drizzle/0007_patient_file_uploads.sql");
  assert.match(schema, /export const patientFileUploads = pgTable\(\s*"patient_file_uploads"/);
  assert.match(schema, /objectKey:\s*text\("object_key"\)/);
  assert.match(schema, /expiresAt:\s*timestamp\("expires_at"\)/);
  assert.match(migration, /CREATE TABLE "patient_file_uploads"/);
  assert.match(migration, /patient_file_uploads_owner_id_user_id_fk/);
  const consultationMigration = await source("drizzle/0008_consultation_file_object_keys.sql");
  assert.match(consultationMigration, /ADD COLUMN "object_key" text/);
  assert.match(consultationMigration, /ALTER COLUMN "file_url" DROP NOT NULL/);
});

test("upload capacity is enforced by a per-patient PostgreSQL reservation lock", async () => {
  const migration = await source("drizzle/0009_atomic_patient_upload_limit.sql");
  const journal = await source("drizzle/meta/_journal.json");
  const route = await source("app/api/upload/route.ts");
  assert.match(migration, /pg_advisory_xact_lock\(48107,\s*hashtext\(NEW\.owner_id\)\)/);
  assert.match(migration, /patient_file_uploads_pending_limit/);
  assert.match(migration, /expires_at > statement_timestamp\(\)/);
  assert.match(journal, /0009_atomic_patient_upload_limit/);
  assert.doesNotMatch(route, /MAX_PENDING_UPLOADS|pendingUploads\s*=/);
  assert.match(route, /isPendingUploadLimitError/);
  assert.match(route, /releasePendingPatientUploadByStatus/);
});

test("failed R2 uploads release only their reservation and attempt object compensation", async () => {
  const route = await source("app/api/upload/route.ts");
  const directUpload = await source("lib/patient-files/direct-upload.mjs");
  assert.match(directUpload, /release\(id,\s*ownerId,\s*"uploading"\)/);
  assert.match(directUpload, /cleanupFailedFinalization/);
  assert.match(route, /releasePendingPatientUploadByStatus/);
});

test("expired-upload cleanup releases only the expired owner's reservation", async () => {
  const cleanup = await source("lib/patient-files/cleanup.ts");
  const reservations = await source("lib/patient-files/reservations.ts");
  assert.match(cleanup, /deleteExpiredPatientUpload\(db,\s*upload\.id,\s*upload\.ownerId,\s*now\)/);
  assert.match(reservations, /eq\(patientFileUploads\.id,\s*id\)/);
  assert.match(reservations, /eq\(patientFileUploads\.ownerId,\s*ownerId\)/);
  assert.match(reservations, /lte\(patientFileUploads\.expiresAt,\s*now\)/);
});

test("consultation submission links only the authenticated patient's uploaded IDs", async () => {
  const form = await source("components/consultations/ConsultationForm.tsx");
  const action = await source("lib/actions/consultations.ts");
  assert.match(form, /uploadedFileIds/);
  assert.match(form, /createConsultation\(\{[\s\S]*?uploadedFileIds/);
  assert.match(action, /uploadedFileIds/);
  assert.match(action, /patientFileUploads\.ownerId/);
  assert.match(action, /consultationFiles/);
});

test("removing a pending attachment deletes its private object", async () => {
  const route = await source("app/api/uploads/[uploadId]/route.ts");
  const authorization = await source("lib/patient-files/authorize-patient.ts");
  assert.match(route, /export async function DELETE/);
  assert.match(route, /requirePatientUploadAccess/);
  assert.match(authorization, /auth\.api\.getSession/);
  assert.match(route, /uploadedBy|ownerId/);
  assert.match(route, /deletePatientFile/);
  assert.match(route, /\.for\("update"\)/);
  assert.match(route, /set\(\{ status: "deleting" \}\)/);
});

test("consultation downloads require patient ownership or assigned clinician access", async () => {
  const route = await source("app/api/consultation-files/[fileId]/route.ts");
  const policy = await source("lib/patient-files/policy.mjs");
  assert.match(route, /canAccessConsultationFile/);
  assert.match(policy, /consultation\.patientId === user\.id/);
  assert.match(policy, /consultation\.clinicianId === user\.id/);
  assert.match(route, /Cache-Control.*no-store/);
  assert.doesNotMatch(route, /getSignedUrl|NEXT_PUBLIC_/);
});

test("legacy consultation attachments remain authorization-gated compatibility streams", async () => {
  const route = await source("app/api/consultation-files/[fileId]/route.ts");
  assert.match(route, /legacyUpload/);
  assert.match(route, /readFile\(uploadPath\)/);
  assert.match(route, /\[A-Za-z0-9_-]/);
  assert.match(route, /Cache-Control.*no-store/);
});

test("patient and clinician attachment links use the protected download endpoint", async () => {
  const patient = await source("app/[locale]/(authenticated)/dashboard/patient/consultations/[id]/client.tsx");
  const clinician = await source("app/[locale]/(authenticated)/dashboard/clinician/consultations/[id]/client.tsx");
  const uploader = await source("components/upload/FileUploader.tsx");
  assert.match(patient, /\/api\/consultation-files\/\$\{encodeURIComponent\(f\.id\)\}/);
  assert.match(clinician, /\/api\/consultation-files\/\$\{encodeURIComponent\(f\.id\)\}/);
  assert.doesNotMatch(patient, /href=\{f\.fileUrl\}/);
  assert.doesNotMatch(clinician, /href=\{f\.fileUrl\}/);
  assert.match(uploader, /import Image from "next\/image"/);
  assert.doesNotMatch(uploader, /MediaImage/);
});

test("orphan cleanup is secret-protected and deletes only expired unreferenced patient objects", async () => {
  const route = await source("app/api/cron/cleanup-patient-uploads/route.ts");
  const cleanup = await source("lib/patient-files/cleanup.ts");
  assert.match(route, /PATIENT_UPLOAD_CLEANUP_SECRET/);
  assert.match(route, /timingSafeEqual/);
  assert.match(cleanup, /expiresAt/);
  assert.match(cleanup, /consultationFiles/);
  assert.match(cleanup, /deletePatientFile/);
  assert.match(cleanup, /set\(\{ status: "deleting" \}\)/);
});
