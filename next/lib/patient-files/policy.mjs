export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const signatures = {
  "application/pdf": (bytes) =>
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d,
  "image/jpeg": (bytes) =>
    bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  "image/png": (bytes) =>
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a,
  "image/gif": (bytes) =>
    bytes.length >= 6 &&
    String.fromCharCode(...bytes.subarray(0, 6)).match(/^GIF8[79]a$/) !== null,
  "image/webp": (bytes) =>
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP",
};

const extensions = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
};

/**
 * @param {string} contentType
 * @param {Uint8Array} bytes
 * @param {number} size
 * @returns {{extension: string, contentType: string} | null}
 */
export function validatePatientFile(contentType, bytes, size) {
  if (
    !Object.hasOwn(extensions, contentType) ||
    !Number.isSafeInteger(size) ||
    size <= 0 ||
    size > MAX_UPLOAD_BYTES ||
    bytes.byteLength !== size ||
    !signatures[contentType](bytes)
  ) {
    return null;
  }

  return { extension: extensions[contentType], contentType };
}

/**
 * @param {string} contentType
 * @param {number} size
 * @returns {{extension: string, contentType: string} | null}
 */
export function validatePatientFileIntent(contentType, size) {
  if (
    !Object.hasOwn(extensions, contentType) ||
    !Number.isSafeInteger(size) ||
    size <= 0 ||
    size > MAX_UPLOAD_BYTES
  ) {
    return null;
  }

  return { extension: extensions[contentType], contentType };
}

/**
 * @param {{user?: {id?: string, role?: string}} | null | undefined} session
 * @param {{patientId: string, clinicianId: string | null}} consultation
 */
export function canAccessConsultationFile(session, consultation) {
  const user = session?.user;
  if (!user?.id) return false;
  if (user.role === "patient") return consultation.patientId === user.id;
  if (user.role === "clinician") return consultation.clinicianId === user.id;
  return false;
}

/**
 * @param {{key: string, lastModified?: Date | null | undefined}[]} objects
 * @param {Set<string>} referencedKeys
 * @param {Date} cutoff
 */
export function selectOrphanedPatientObjects(objects, referencedKeys, cutoff) {
  const patientObjectKey = /^patient-files\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:jpg|png|gif|webp|pdf)$/i;
  return objects.filter(
    (object) =>
      patientObjectKey.test(object.key) &&
      object.lastModified instanceof Date &&
      object.lastModified < cutoff &&
      !referencedKeys.has(object.key),
  );
}
