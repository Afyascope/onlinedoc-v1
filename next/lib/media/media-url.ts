const R2_HOST_SUFFIX = ".r2.cloudflarestorage.com";

function normalizePrefix(prefix: string | undefined): string {
  const trimmed = (prefix ?? "products/").replace(/^\/+|\/+$/g, "");
  return trimmed ? `${trimmed}/` : "";
}

function productPrefix(override?: string): string {
  return normalizePrefix(override ?? process.env.R2_PRODUCT_PREFIX);
}

function defaultApiOrigin(): string {
  return (process.env.NEXT_PUBLIC_API_URL || "http://localhost:1337").replace(/\/+$/, "");
}

function safeDecode(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function isSafePath(value: string): boolean {
  return value.split("/").every((segment) => segment !== "" && segment !== "." && segment !== "..");
}

export function isR2ObjectUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      parsed.hostname.toLowerCase().endsWith(R2_HOST_SUFFIX)
    );
  } catch {
    return false;
  }
}

export function r2MediaProxyPath(url: string, prefixOverride?: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (!parsed.hostname.toLowerCase().endsWith(R2_HOST_SUFFIX)) return null;

  const prefix = productPrefix(prefixOverride);
  if (!prefix) return null;

  const encodedSegments = parsed.pathname.split("/").filter(Boolean);
  const decoded = encodedSegments.map(safeDecode);
  if (decoded.some((segment) => segment === null)) return null;

  const key = (decoded as string[]).join("/");
  if (!key.startsWith(prefix) || !isSafePath(key)) return null;
  return `/api/media/${key.split("/").map(encodeURIComponent).join("/")}`;
}

export interface ResolveMediaOptions {
  apiOrigin?: string;
  productPrefix?: string;
}

export function resolveMediaUrl(
  url: string | null | undefined,
  options: ResolveMediaOptions = {},
): string | null {
  if (typeof url !== "string") return null;

  const value = url.trim();
  if (!value) return null;

  if (value.startsWith("/api/media/")) {
    if (value.includes("\\") || value.split(/[?#]/)[0].split("/").includes("..")) return null;
    return value;
  }

  if (value.startsWith("//")) return null;

  if (value.startsWith("/")) {
    if (value.includes("\\")) return null;
    const origin = (options.apiOrigin ?? defaultApiOrigin()).replace(/\/+$/, "");
    try {
      const parsed = new URL(origin);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    } catch {
      return null;
    }
    return `${origin}${value}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }
  if (parsed.protocol === "blob:") return parsed.href;
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;

  if (isR2ObjectUrl(parsed.href)) {
    return r2MediaProxyPath(parsed.href, options.productPrefix);
  }

  return parsed.href;
}
