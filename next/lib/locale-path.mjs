const SUPPORTED_LOCALES = ["en", "sw"];

export function getLocaleFromPathname(pathname) {
  if (typeof pathname !== "string") return null;
  const firstSegment = pathname.split(/[/?#]/, 3)[1];
  return SUPPORTED_LOCALES.includes(firstSegment) ? firstSegment : null;
}

export function localizedPath(locale, path) {
  const safeLocale = typeof locale === "string" && SUPPORTED_LOCALES.includes(locale)
    ? locale
    : "en";
  const raw = typeof path === "string" && path.length > 0 ? path : "/";

  if (/^https?:\/\//i.test(raw)) return raw;

  const normalized = raw.startsWith("/") ? raw : `/${raw}`;

  if (SUPPORTED_LOCALES.some((supported) =>
    normalized === `/${supported}` || normalized.startsWith(`/${supported}/`))) {
    return normalized;
  }

  return `/${safeLocale}${normalized === "/" ? "" : normalized}`;
}
