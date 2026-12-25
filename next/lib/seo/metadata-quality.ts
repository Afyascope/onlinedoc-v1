const defaults = {
  en: {
    title: "Online health services",
    description:
      "Explore health information and services from OnlineDoc Healthcare, including online consultations and digital health resources.",
  },
  sw: {
    title: "Huduma za afya mtandaoni",
    description:
      "Pata taarifa za afya zinazoaminika na uchunguze huduma za afya za OnlineDoc Healthcare, ikiwemo ushauri wa afya mtandaoni na rasilimali za kidijitali.",
  },
} as const;

const genericTitles = new Set([
  "onlinedoc",
  "onlinedoc healthcare",
  "onlinedoc kenya",
  "onlinedoc kenya | online health services",
  "onlinedoc | online health services",
  "onlinedoc healthcare | online health services",
  "onlinedoc healthcare | online doctor consultations & health library",
  "onlinedoc | online doctor consultations & health library",
]);

export function metadataFallback(locale: string) {
  return locale === "sw" ? defaults.sw : defaults.en;
}

export function resolveMetadataTitle(
  value: unknown,
  fallbackTitle: string | undefined,
  locale = "en",
): string {
  const fallback = normalizeMetadataTitle(fallbackTitle, locale) || metadataFallback(locale).title;
  const source = isGenericMetadataTitle(value) ? fallbackTitle : value;
  return normalizeMetadataTitle(source, locale) || fallback;
}

export function isGenericMetadataTitle(value: unknown): boolean {
  return typeof value === "string"
    && genericTitles.has(value.trim().replace(/\s+/g, " ").toLowerCase());
}

export function normalizeMetadataTitle(value: unknown, locale = "en"): string | undefined {
  if (typeof value !== "string") return undefined;

  const title = value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^OnlineDoc(?:\s+(?:Healthcare|Kenya))?\s*[|:–—-]\s*/i, "")
    .replace(/\s*[|:–—-]\s*OnlineDoc(?:\s+(?:Healthcare|Kenya))?$/i, "")
    .trim();
  if (!title) return undefined;

  return title.charAt(0).toLocaleUpperCase(locale === "sw" ? "sw" : "en") + title.slice(1);
}

export function isMeaningfulMetadataDescription(value: unknown): value is string {
  if (typeof value !== "string") return false;

  const description = value.trim();
  if (!description) return false;
  return !/^(?:instructions?|description|content|details?|information|learn more|read more|health information|coming soon)[.!…\s]*$/i.test(
    description,
  );
}
