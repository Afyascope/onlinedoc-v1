import { resolveMediaUrl } from "../media/media-url";

function isPlainObject(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isStrapiMedia(value: Record<string, any>): boolean {
  return typeof value.url === "string";
}

export function sanitizeStrapiMediaUrls<T>(
  value: T,
  apiOrigin = process.env.NEXT_PUBLIC_API_URL || "http://localhost:1337",
): T {
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeStrapiMediaUrls(entry, apiOrigin)) as T;
  }
  if (!isPlainObject(value)) return value;
  const record = value as Record<string, any>;

  for (const [key, child] of Object.entries(record)) {
    if (isPlainObject(child) || Array.isArray(child)) {
      record[key] = sanitizeStrapiMediaUrls(child, apiOrigin);
    }
  }

  if (isStrapiMedia(record)) {
    record.url = resolveMediaUrl(record.url, { apiOrigin });
  }

  return record as T;
}
