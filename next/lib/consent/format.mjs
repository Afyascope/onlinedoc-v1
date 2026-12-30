export function formatConsentDate(dateString, locale = "en") {
  if (typeof dateString !== "string") return "";
  const dateOnly = dateString.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) return "";
  const parsed = new Date(`${dateOnly}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== dateOnly) {
    return "";
  }
  const intlLocale = locale === "sw" ? "sw-KE" : "en-KE";
  return new Intl.DateTimeFormat(intlLocale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}
