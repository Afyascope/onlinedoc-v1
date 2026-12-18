export function authClientBaseURL(browserOrigin, serverOrigin) {
  return browserOrigin || serverOrigin;
}

export function sameOriginFromRequest(request) {
  if (!request?.headers) return [];

  const origin = request.headers.get("origin");
  if (!origin) return [];

  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return [];

    const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const host = forwardedHost || request.headers.get("host") || new URL(request.url).host;

    return host && parsed.host === host ? [parsed.origin] : [];
  } catch {
    return [];
  }
}
