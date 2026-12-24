import { resolveMediaUrl } from "../media/media-url";

export function strapiImage(url: string): string {
  return resolveMediaUrl(url) ?? "";
}
