import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import postgres from "postgres";
import { applyMigrations, applyTestDatabaseEnvironment, resetTestSchema } from "./support.mjs";
import { createPatientUploadIntent } from "../lib/patient-files/direct-upload.mjs";

const databaseUrl = applyTestDatabaseEnvironment("PATIENT_UPLOAD_TEST_DATABASE_URL");
const patientId = "upload-limit-patient";
const otherPatientId = "upload-limit-other-patient";

let sql;
let reservationSql;
let testDb;
let patientFileUploads;
let releasePendingPatientUpload;
let releasePendingPatientUploadByStatus;
let deleteExpiredPatientUpload;
let isPendingUploadLimitError;

function upload(id, ownerId, expiresAt = new Date(Date.now() + 60_000)) {
  return sql`
    INSERT INTO patient_file_uploads
      (id, owner_id, object_key, file_name, file_type, file_size, status, created_at, expires_at)
    VALUES
      (${id}, ${ownerId}, ${`patient-files/${id}.pdf`}, 'Patient document.pdf',
       'application/pdf', 100, 'ready', now(), ${expiresAt})
  `;
}

async function tryUpload(id, ownerId, expiresAt) {
  try {
    await upload(id, ownerId, expiresAt);
    return true;
  } catch (error) {
    if (
      error?.code === "23514" &&
      (error?.constraint_name === "patient_file_uploads_pending_limit" ||
        error?.constraint === "patient_file_uploads_pending_limit")
    ) {
      return false;
    }
    throw error;
  }
}

async function tryCreateDirectUploadIntent(ownerId) {
  try {
    const result = await createPatientUploadIntent({
      ownerId,
      contentType: "application/pdf",
      fileSize: 100,
      reserve: (reservation) =>
        testDb.insert(patientFileUploads).values(reservation),
      release: releasePendingPatientUploadByStatus,
      createObjectKey: (id, extension) => `patient-files/${id}.${extension}`,
      presign: async () => "https://r2.invalid/signed-put",
    });
    return result.ok;
  } catch (error) {
    if (isPendingUploadLimitError(error)) return false;
    throw error;
  }
}

before(async () => {
  sql = postgres(databaseUrl, { ssl: false, max: 24, connect_timeout: 10 });
  await resetTestSchema(sql);
  await applyMigrations(sql);
  const [drizzleModule, schema, reservations] = await Promise.all([
    import("drizzle-orm/postgres-js"),
    import("../db/schema.ts"),
    import("../lib/patient-files/reservations.ts"),
  ]);
  reservationSql = postgres(databaseUrl, { ssl: false, max: 4, connect_timeout: 10 });
  testDb = drizzleModule.drizzle(reservationSql, { schema });
  ({ patientFileUploads } = schema);
  ({
    releasePendingPatientUpload,
    releasePendingPatientUploadByStatus,
    deleteExpiredPatientUpload,
    isPendingUploadLimitError,
  } = reservations);
  await sql`
    INSERT INTO "user" (id, name, email, email_verified, role, clinician_status, created_at, updated_at) VALUES
      (${patientId}, 'Upload Test Patient', 'upload-limit@test.invalid', true, 'patient', 'PENDING', now(), now()),
      (${otherPatientId}, 'Other Upload Test Patient', 'upload-limit-other@test.invalid', true, 'patient', 'PENDING', now(), now())
  `;
});

beforeEach(async () => {
  await sql`DELETE FROM patient_file_uploads`;
});

after(async () => {
  if (reservationSql) await reservationSql.end({ timeout: 1 }).catch(() => undefined);
  if (sql) await sql.end({ timeout: 1 }).catch(() => undefined);
});

test("simultaneous reservations for one patient never exceed five", async () => {
  const attempts = await Promise.all(
    Array.from({ length: 20 }, (_, index) =>
      tryUpload(`concurrent-${index}`, patientId),
    ),
  );

  assert.equal(attempts.filter(Boolean).length, 5);
  const [result] = await sql`
    SELECT count(*)::int AS count
    FROM patient_file_uploads
    WHERE owner_id = ${patientId} AND expires_at > now()
  `;
  assert.equal(result.count, 5);
});

test("concurrent direct upload intents respect the PostgreSQL per-patient limit", async () => {
  const attempts = await Promise.all(
    Array.from({ length: 20 }, () => tryCreateDirectUploadIntent(patientId)),
  );

  assert.equal(attempts.filter(Boolean).length, 5);
  const [result] = await sql`
    SELECT count(*)::int AS count
    FROM patient_file_uploads
    WHERE owner_id = ${patientId} AND expires_at > now()
  `;
  assert.equal(result.count, 5);
});

test("failed upload releases only its own patient's reservation", async () => {
  const failedId = "failed-r2-upload";
  await upload(failedId, patientId);
  const wrongOwnerDelete = await releasePendingPatientUpload(testDb, failedId, otherPatientId);
  assert.equal(wrongOwnerDelete, false);

  const ownReservationDelete = await releasePendingPatientUpload(testDb, failedId, patientId);
  assert.equal(ownReservationDelete, true);

  const accepted = await Promise.all(
    Array.from({ length: 6 }, (_, index) =>
      tryUpload(`after-failure-${index}`, patientId),
    ),
  );
  assert.equal(accepted.filter(Boolean).length, 5);
});

test("expired reservations are replaceable and cleanup preserves active reservations", async () => {
  const expiredAt = new Date(Date.now() - 60_000);
  for (let index = 0; index < 5; index += 1) {
    await upload(`expired-${index}`, patientId, expiredAt);
  }

  const accepted = await Promise.all(
    Array.from({ length: 7 }, (_, index) =>
      tryUpload(`replacement-${index}`, patientId),
    ),
  );
  assert.equal(accepted.filter(Boolean).length, 5);

  for (let index = 0; index < 5; index += 1) {
    const removed = await deleteExpiredPatientUpload(
      testDb,
      `expired-${index}`,
      patientId,
      new Date(),
    );
    assert.equal(removed, true);
  }
  const sixthActive = await tryUpload("sixth-active", patientId);
  assert.equal(sixthActive, false);
});

test("different patients reserve capacity independently", async () => {
  const accepted = await Promise.all(
    Array.from({ length: 6 }, (_, index) =>
      tryUpload(`other-patient-${index}`, otherPatientId),
    ),
  );
  assert.equal(accepted.filter(Boolean).length, 5);
});
