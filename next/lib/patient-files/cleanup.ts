import "server-only";

import { and, eq, inArray, lte } from "drizzle-orm";
import { db } from "@/db";
import { consultationFiles, patientFileUploads } from "@/db/schema";
import { deleteExpiredPatientUpload } from "@/lib/patient-files/reservations";
import { deletePatientFile, listPatientFileObjects } from "@/lib/storage/patient-files";
import { selectOrphanedPatientObjects } from "@/lib/patient-files/policy.mjs";

const ORPHAN_GRACE_PERIOD_MS = 24 * 60 * 60 * 1000;

export async function cleanupOrphanedPatientUploads(now = new Date()) {
  const expiredUploads = await db.transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(patientFileUploads)
      .where(lte(patientFileUploads.expiresAt, now))
      .for("update");
    if (rows.length > 0) {
      await tx
        .update(patientFileUploads)
        .set({ status: "deleting" })
        .where(inArray(patientFileUploads.id, rows.map((row) => row.id)));
    }
    return rows;
  });

  let expiredUploadCount = 0;
  let deletedOrphanCount = 0;
  let failedCount = 0;

  for (const upload of expiredUploads) {
    try {
      await deletePatientFile(upload.objectKey);
      if (await deleteExpiredPatientUpload(db, upload.id, upload.ownerId, now)) {
        expiredUploadCount += 1;
      }
    } catch {
      failedCount += 1;
    }
  }

  const [pendingRows, linkedRows] = await Promise.all([
    db.select({ objectKey: patientFileUploads.objectKey }).from(patientFileUploads),
    db.select({ objectKey: consultationFiles.objectKey }).from(consultationFiles),
  ]);
  const referencedKeys = new Set([
    ...pendingRows.map((row) => row.objectKey),
    ...linkedRows.flatMap((row) => (row.objectKey ? [row.objectKey] : [])),
  ]);
  const cutoff = new Date(now.getTime() - ORPHAN_GRACE_PERIOD_MS);
  const orphanObjects = selectOrphanedPatientObjects(
    await listPatientFileObjects(),
    referencedKeys,
    cutoff,
  );

  for (const object of orphanObjects) {
    try {
      await deletePatientFile(object.key);
      deletedOrphanCount += 1;
    } catch {
      failedCount += 1;
    }
  }

  return { expiredUploadCount, deletedOrphanCount, failedCount };
}
