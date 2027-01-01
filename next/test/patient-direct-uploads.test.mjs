import assert from "node:assert/strict";
import test from "node:test";
import * as directUpload from "../lib/patient-files/direct-upload.mjs";

const now = new Date("2026-02-01T00:00:00.000Z");
const uploadId = "11111111-1111-4111-8111-111111111111";
const finalObjectId = "22222222-2222-4222-8222-222222222222";
const patientId = "patient-a";
const otherPatientId = "patient-b";
const stagingKey = `patient-files/${uploadId}.pdf`;
const pdfBytes = new TextEncoder().encode("%PDF-1.7");

test("valid upload intent reserves ownership before issuing a short-lived signed PUT", async () => {
  const reserved = [];
  const operations = [];
  let signed;
  const createIntent = directUpload.createPatientUploadIntent;
  assert.equal(typeof createIntent, "function");
  if (typeof createIntent !== "function") return;

  const result = await createIntent({
    ownerId: patientId,
    contentType: "application/pdf",
    fileSize: pdfBytes.byteLength,
    now,
    createId: () => uploadId,
    createObjectKey: (id, extension) => `patient-files/${id}.${extension}`,
    reserve: async (reservation) => {
      operations.push("reserve");
      reserved.push(reservation);
    },
    release: async () => assert.fail("valid presign must not release its reservation"),
    presign: async (...args) => {
      operations.push("presign");
      signed = args;
      return "https://r2.invalid/signed-put";
    },
  });

  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.uploadUrl, "https://r2.invalid/signed-put");
  assert.equal(result.fileName, "Patient document.pdf");
  assert.equal(reserved[0].ownerId, patientId);
  assert.deepEqual(operations, ["reserve", "presign"]);
  assert.equal(reserved[0].status, "uploading");
  assert.equal(reserved[0].objectKey, stagingKey);
  assert.equal(
    reserved[0].expiresAt.getTime(),
    now.getTime() + 24 * 60 * 60 * 1000,
  );
  assert.equal(signed[0], stagingKey);
  assert.equal(signed[1], "application/pdf");
  assert.equal(signed[2], pdfBytes.byteLength);
  assert.equal(signed[3], 300);
});

test("invalid MIME types and oversized or empty files do not reserve storage", async () => {
  const createIntent = directUpload.createPatientUploadIntent;
  assert.equal(typeof createIntent, "function");
  if (typeof createIntent !== "function") return;

  let reservations = 0;
  const create = (contentType, fileSize) =>
    createIntent({
      ownerId: patientId,
      contentType,
      fileSize,
      createId: () => uploadId,
      createObjectKey: () => stagingKey,
      reserve: async () => reservations++,
      release: async () => {},
      presign: async () => assert.fail("invalid intent must not be signed"),
    });

  assert.deepEqual(await create("text/html", 10), { ok: false, reason: "invalid" });
  assert.deepEqual(await create("image/png", 10 * 1024 * 1024 + 1), {
    ok: false,
    reason: "invalid",
  });
  assert.deepEqual(await create("image/png", 0), { ok: false, reason: "invalid" });
  assert.equal(reservations, 0);
});

test("a presign failure releases only the newly created patient's reservation", async () => {
  const createIntent = directUpload.createPatientUploadIntent;
  assert.equal(typeof createIntent, "function");
  if (typeof createIntent !== "function") return;

  const released = [];
  await assert.rejects(
    createIntent({
      ownerId: patientId,
      contentType: "application/pdf",
      fileSize: pdfBytes.byteLength,
      now,
      createId: () => uploadId,
      createObjectKey: (id, extension) => `patient-files/${id}.${extension}`,
      reserve: async () => {},
      release: async (...args) => released.push(args),
      presign: async () => {
        throw new Error("storage signer unavailable");
      },
    }),
  );
  assert.deepEqual(released, [[uploadId, patientId, "uploading"]]);
});

function completionFixture({
  ownerId = patientId,
  expiresAt = new Date(now.getTime() + 60_000),
  objectContentType = "application/pdf",
  objectBytes = pdfBytes,
  headContentLength,
  putError,
} = {}) {
  let reservation = {
    id: uploadId,
    ownerId,
    objectKey: stagingKey,
    fileName: "Patient document.pdf",
    fileType: "application/pdf",
    fileSize: pdfBytes.byteLength,
    status: "uploading",
    createdAt: now,
    expiresAt,
  };
  const objects = new Map([
    [stagingKey, { contentType: objectContentType, bytes: new Uint8Array(objectBytes) }],
  ]);
  const events = [];
  let finalizationExpiry;
  const repository = {
    async claim(id, claimantId, at, verificationExpiry) {
      events.push(["claim", id, claimantId]);
      if (
        !reservation ||
        reservation.id !== id ||
        reservation.ownerId !== claimantId ||
        reservation.status !== "uploading" ||
        reservation.expiresAt <= at
      ) {
        return null;
      }
      reservation = { ...reservation, status: "verifying", expiresAt: verificationExpiry };
      return { ...reservation };
    },
    async finalize(id, claimantId, oldKey, newKey, _at, expiresAt) {
      if (
        !reservation ||
        reservation.id !== id ||
        reservation.ownerId !== claimantId ||
        reservation.objectKey !== oldKey ||
        reservation.status !== "verifying"
      ) {
        return false;
      }
      reservation = { ...reservation, objectKey: newKey, status: "ready", expiresAt };
      finalizationExpiry = expiresAt;
      return true;
    },
    async release(id, claimantId, status) {
      events.push(["release", id, claimantId, status]);
      if (
        reservation?.id === id &&
        reservation.ownerId === claimantId &&
        reservation.status === status
      ) {
        reservation = null;
        return true;
      }
      return false;
    },
  };
  const storage = {
    objectKey: (id, extension) => `patient-files/${id}.${extension}`,
    async head(key) {
      const object = objects.get(key);
      return object
        ? {
            contentType: object.contentType,
            contentLength: headContentLength ?? object.bytes.byteLength,
          }
        : null;
    },
    async read(key, maxBytes) {
      const object = objects.get(key);
      return object && object.bytes.byteLength <= maxBytes
        ? new Uint8Array(object.bytes)
        : null;
    },
    async put(key, bytes, contentType) {
      if (putError) throw putError;
      objects.set(key, { contentType, bytes: new Uint8Array(bytes) });
    },
    async delete(key) {
      objects.delete(key);
    },
  };

  return {
    repository,
    storage,
    objects,
    events,
    get finalizationExpiry() {
      return finalizationExpiry;
    },
    get reservation() {
      return reservation;
    },
  };
}

function complete(fixture, claimantId = patientId) {
  assert.equal(typeof directUpload.completePatientUpload, "function");
  if (typeof directUpload.completePatientUpload !== "function") return null;
  return directUpload.completePatientUpload({
    id: uploadId,
    ownerId: claimantId,
    now,
    clock: () => now,
    createId: () => finalObjectId,
    createObjectKey: (id, extension) => `patient-files/${id}.${extension}`,
    repository: fixture.repository,
    storage: fixture.storage,
  });
}

test("expired reservations and cross-patient completion are rejected before storage access", async () => {
  const completeUpload = directUpload.completePatientUpload;
  assert.equal(typeof completeUpload, "function");
  if (typeof completeUpload !== "function") return;

  const expired = completionFixture({ expiresAt: new Date(now.getTime() - 1) });
  assert.deepEqual(await complete(expired), { ok: false, reason: "unavailable" });
  assert.deepEqual(expired.events, [["claim", uploadId, patientId]]);

  const otherOwner = completionFixture();
  assert.deepEqual(await complete(otherOwner, otherPatientId), {
    ok: false,
    reason: "unavailable",
  });
  assert.deepEqual(otherOwner.events, [["claim", uploadId, otherPatientId]]);
});

test("completion rejects mismatched MIME, size, and file signatures", async () => {
  const wrongMime = completionFixture({ objectContentType: "image/png" });
  assert.deepEqual(await complete(wrongMime), { ok: false, reason: "invalid" });
  assert.equal(wrongMime.reservation, null);
  assert.equal(wrongMime.objects.has(stagingKey), false);

  const wrongSignature = completionFixture({
    objectBytes: new TextEncoder().encode("NOTPDF!!"),
  });
  assert.deepEqual(await complete(wrongSignature), { ok: false, reason: "invalid" });
  assert.equal(wrongSignature.reservation, null);

  const oversized = completionFixture({
    objectBytes: new Uint8Array(10 * 1024 * 1024 + 1),
    headContentLength: pdfBytes.byteLength,
  });
  assert.deepEqual(await complete(oversized), { ok: false, reason: "invalid" });
  assert.equal(oversized.reservation, null);
});

test("completion finalizes once to an immutable key separate from the replayable staging key", async () => {
  const fixture = completionFixture();
  const result = await complete(fixture);

  assert.equal(result.ok, true);
  if (!result.ok) return;
  const finalKey = `patient-files/${finalObjectId}.pdf`;
  assert.equal(result.objectKey, finalKey);
  assert.equal(fixture.reservation.status, "ready");
  assert.equal(fixture.reservation.objectKey, finalKey);
  assert.equal(
    fixture.finalizationExpiry.getTime(),
    now.getTime() + 24 * 60 * 60 * 1000,
  );
  assert.equal(fixture.objects.has(stagingKey), false);

  const finalBytes = fixture.objects.get(finalKey).bytes;
  await fixture.storage.put(stagingKey, new TextEncoder().encode("%PDF-replay"), "application/pdf");
  assert.deepEqual(await complete(fixture), { ok: false, reason: "unavailable" });
  assert.deepEqual(fixture.objects.get(finalKey).bytes, finalBytes);
});

test("a failed final-object write releases the reservation and attempts staging cleanup", async () => {
  const fixture = completionFixture({ putError: new Error("R2 write failed") });

  await assert.rejects(complete(fixture));
  assert.equal(fixture.reservation, null);
  assert.equal(fixture.objects.has(stagingKey), false);
  assert.ok(fixture.events.some(([event, , , status]) => event === "release" && status === "verifying"));
});
