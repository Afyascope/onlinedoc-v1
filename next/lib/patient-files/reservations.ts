import { and, eq, gt, lte } from "drizzle-orm";
import type { db } from "@/db";
import { patientFileUploads } from "@/db/schema";

const PENDING_UPLOAD_LIMIT_CONSTRAINT = "patient_file_uploads_pending_limit";

export function isPendingUploadLimitError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const details = error as Record<string, unknown>;
  return (
    details.code === "23514" &&
    (details.constraint_name === PENDING_UPLOAD_LIMIT_CONSTRAINT ||
      details.constraint === PENDING_UPLOAD_LIMIT_CONSTRAINT)
  );
}

export async function releasePendingPatientUpload(
  database: typeof db,
  id: string,
  ownerId: string,
): Promise<boolean> {
  const deleted = await database
    .delete(patientFileUploads)
    .where(and(eq(patientFileUploads.id, id), eq(patientFileUploads.ownerId, ownerId)))
    .returning({ id: patientFileUploads.id });
  return deleted.length === 1;
}

export async function deleteExpiredPatientUpload(
  database: typeof db,
  id: string,
  ownerId: string,
  now: Date,
): Promise<boolean> {
  const deleted = await database
    .delete(patientFileUploads)
    .where(
      and(
        eq(patientFileUploads.id, id),
        eq(patientFileUploads.ownerId, ownerId),
        lte(patientFileUploads.expiresAt, now),
      ),
    )
    .returning({ id: patientFileUploads.id });
  return deleted.length === 1;
}

export async function releasePendingPatientUploadByStatus(
  database: typeof db,
  id: string,
  ownerId: string,
  status: string,
): Promise<boolean> {
  const deleted = await database
    .delete(patientFileUploads)
    .where(
      and(
        eq(patientFileUploads.id, id),
        eq(patientFileUploads.ownerId, ownerId),
        eq(patientFileUploads.status, status),
      ),
    )
    .returning({ id: patientFileUploads.id });
  return deleted.length === 1;
}

export async function claimPendingPatientUpload(
  database: typeof db,
  id: string,
  ownerId: string,
  now: Date,
  verificationExpiry: Date,
) {
  const [claimed] = await database
    .update(patientFileUploads)
    .set({ status: "verifying", expiresAt: verificationExpiry })
    .where(
      and(
        eq(patientFileUploads.id, id),
        eq(patientFileUploads.ownerId, ownerId),
        eq(patientFileUploads.status, "uploading"),
        gt(patientFileUploads.expiresAt, now),
      ),
    )
    .returning();
  return claimed ?? null;
}

export async function finalizePendingPatientUpload(
  database: typeof db,
  id: string,
  ownerId: string,
  stagingKey: string,
  finalKey: string,
  now: Date,
  expiresAt: Date,
): Promise<boolean> {
  const updated = await database
    .update(patientFileUploads)
    .set({ objectKey: finalKey, status: "ready", expiresAt })
    .where(
      and(
        eq(patientFileUploads.id, id),
        eq(patientFileUploads.ownerId, ownerId),
        eq(patientFileUploads.objectKey, stagingKey),
        eq(patientFileUploads.status, "verifying"),
        gt(patientFileUploads.expiresAt, now),
      ),
    )
    .returning({ id: patientFileUploads.id });
  return updated.length === 1;
}
