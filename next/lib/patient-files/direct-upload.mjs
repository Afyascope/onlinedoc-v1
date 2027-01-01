import { randomUUID } from "node:crypto";
import {
  validatePatientFile,
  validatePatientFileIntent,
} from "./policy.mjs";

export const PATIENT_UPLOAD_URL_TTL_SECONDS = 300;
const PENDING_UPLOAD_TTL_MS = 24 * 60 * 60 * 1000;
const VERIFYING_UPLOAD_TTL_MS = 15 * 60 * 1000;

/**
 * @typedef {{
 *   id: string;
 *   ownerId: string;
 *   objectKey: string;
 *   fileName: string;
 *   fileType: string;
 *   fileSize: number;
 *   status: string;
 *   createdAt: Date;
 *   expiresAt: Date;
 * }} PatientUploadReservation
 */

/**
 * @param {{
 *   ownerId: string;
 *   contentType: string;
 *   fileSize: number;
 *   now?: Date;
 *   createId?: () => string;
 *   createObjectKey: (id: string, extension: string) => string;
 *   reserve: (reservation: PatientUploadReservation) => Promise<unknown>;
 *   release: (id: string, ownerId: string, status: string) => Promise<unknown>;
 *   presign: (key: string, contentType: string, size: number, expiresIn: number) => Promise<string>;
 *   onCleanupFailure?: () => void;
 * }} input
 * @returns {Promise<
 *   | {ok: true; uploadId: string; objectKey: string; fileName: string; fileType: string; fileSize: number; uploadUrl: string; expiresAt: Date}
 *   | {ok: false; reason: "invalid"}
 * >}
 */
export async function createPatientUploadIntent({
  ownerId,
  contentType,
  fileSize,
  now = new Date(),
  createId = randomUUID,
  createObjectKey,
  reserve,
  release,
  presign,
  onCleanupFailure = () => {},
}) {
  const validated = validatePatientFileIntent(contentType, fileSize);
  if (!validated) return { ok: false, reason: "invalid" };

  const id = createId();
  const objectKey = createObjectKey(id, validated.extension);
  const expiresAt = new Date(now.getTime() + PENDING_UPLOAD_TTL_MS);
  const reservation = {
    id,
    ownerId,
    objectKey,
    fileName: `Patient document.${validated.extension}`,
    fileType: validated.contentType,
    fileSize,
    status: "uploading",
    createdAt: now,
    expiresAt,
  };

  await reserve(reservation);

  let uploadUrl;
  try {
    uploadUrl = await presign(
      objectKey,
      validated.contentType,
      fileSize,
      PATIENT_UPLOAD_URL_TTL_SECONDS,
    );
  } catch (error) {
    try {
      await release(id, ownerId, "uploading");
    } catch {
      onCleanupFailure();
    }
    throw error;
  }

  return {
    ok: true,
    uploadId: id,
    objectKey,
    fileName: reservation.fileName,
    fileType: validated.contentType,
    fileSize,
    uploadUrl,
    expiresAt,
  };
}

/**
 * @param {{
 *   id: string;
 *   ownerId: string;
 *   now?: Date;
 *   clock?: () => Date;
 *   createId?: () => string;
 *   createObjectKey: (id: string, extension: string) => string;
 *   repository: {
 *     claim: (id: string, ownerId: string, now: Date, verificationExpiry: Date) => Promise<PatientUploadReservation | null>;
 *     finalize: (id: string, ownerId: string, oldKey: string, newKey: string, now: Date, expiresAt: Date) => Promise<boolean>;
 *     release: (id: string, ownerId: string, status: string) => Promise<unknown>;
 *   };
 *   storage: {
 *     head: (key: string) => Promise<{contentType?: string; contentLength?: number} | null>;
 *     read: (key: string, maxBytes: number) => Promise<Uint8Array | null>;
 *     put: (key: string, bytes: Uint8Array, contentType: string) => Promise<void>;
 *     delete: (key: string) => Promise<void>;
 *   };
 *   onCleanupFailure?: () => void;
 * }} input
 * @returns {Promise<
 *   | {ok: true; uploadId: string; objectKey: string; fileName: string; fileType: string; fileSize: number}
 *   | {ok: false; reason: "invalid" | "unavailable"}
 * >}
 */
export async function completePatientUpload({
  id,
  ownerId,
  now = new Date(),
  clock = () => new Date(),
  createId = randomUUID,
  createObjectKey,
  repository,
  storage,
  onCleanupFailure = () => {},
}) {
  const reservation = await repository.claim(
    id,
    ownerId,
    now,
    new Date(now.getTime() + VERIFYING_UPLOAD_TTL_MS),
  );
  if (!reservation) return { ok: false, reason: "unavailable" };

  const stagingKey = reservation.objectKey;
  let finalKey;
  let outcome;
  try {
    const intent = validatePatientFileIntent(reservation.fileType, reservation.fileSize);
    const metadata = intent ? await storage.head(stagingKey) : null;
    if (
      !intent ||
      !metadata ||
      metadata.contentType !== reservation.fileType ||
      metadata.contentLength !== reservation.fileSize
    ) {
      outcome = { ok: false, reason: "invalid" };
    } else {
      const bytes = await storage.read(stagingKey, reservation.fileSize);
      const validated = bytes
        ? validatePatientFile(reservation.fileType, bytes, reservation.fileSize)
        : null;
      if (!bytes || !validated) {
        outcome = { ok: false, reason: "invalid" };
      } else {
        finalKey = createObjectKey(createId(), validated.extension);
        await storage.put(finalKey, bytes, validated.contentType);
        const finalizedAt = clock();
        const finalized = await repository.finalize(
          id,
          ownerId,
          stagingKey,
          finalKey,
          finalizedAt,
          new Date(finalizedAt.getTime() + PENDING_UPLOAD_TTL_MS),
        );
        outcome = finalized
          ? {
              ok: true,
              uploadId: id,
              objectKey: finalKey,
              fileName: `Patient document.${validated.extension}`,
              fileType: validated.contentType,
              fileSize: bytes.byteLength,
            }
          : { ok: false, reason: "unavailable" };
      }
    }
  } catch (error) {
    await cleanupFailedFinalization({
      repository,
      storage,
      id,
      ownerId,
      stagingKey,
      finalKey,
      onCleanupFailure,
    });
    throw error;
  }

  if (!outcome.ok) {
    await cleanupFailedFinalization({
      repository,
      storage,
      id,
      ownerId,
      stagingKey,
      finalKey,
      onCleanupFailure,
    });
    return outcome;
  }

  try {
    await storage.delete(stagingKey);
  } catch {
    onCleanupFailure();
  }
  return outcome;
}

/**
 * @param {{
 *   repository: {release: (id: string, ownerId: string, status: string) => Promise<unknown>};
 *   storage: {delete: (key: string) => Promise<void>};
 *   id: string;
 *   ownerId: string;
 *   stagingKey: string;
 *   finalKey?: string;
 *   onCleanupFailure: () => void;
 * }} input
 */
async function cleanupFailedFinalization({
  repository,
  storage,
  id,
  ownerId,
  stagingKey,
  finalKey,
  onCleanupFailure,
}) {
  const operations = [
    repository.release(id, ownerId, "verifying"),
    storage.delete(stagingKey),
  ];
  if (finalKey) operations.push(storage.delete(finalKey));
  const results = await Promise.allSettled(operations);
  if (results.some((result) => result.status === "rejected")) onCleanupFailure();
}