import { siteUrl } from "@/lib/config";
import { resolveMediaUrl } from "./media-url";

export function absoluteMediaUrl(url?: string | null): string | undefined {
  const resolved = resolveMediaUrl(url);
  if (!resolved) return undefined;
  if (/^https?:\/\//i.test(resolved)) return resolved;
  try {
    const absolute = new URL(resolved, siteUrl());
    return absolute.protocol === "https:" || absolute.protocol === "http:" ? absolute.href : undefined;
  } catch {
    return undefined;
  }
}
