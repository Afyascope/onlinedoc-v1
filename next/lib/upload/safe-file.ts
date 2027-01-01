import { MAX_UPLOAD_BYTES as PATIENT_MAX_UPLOAD_BYTES } from "@/lib/patient-files/policy.mjs";

const MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export const MAX_UPLOAD_BYTES = PATIENT_MAX_UPLOAD_BYTES;

export function isAllowedUploadMime(mime: string): boolean {
  return Object.prototype.hasOwnProperty.call(MIME_EXTENSIONS, mime);
}

export function extensionForMime(mime: string): string | null {
  return isAllowedUploadMime(mime) ? MIME_EXTENSIONS[mime] : null;
}
