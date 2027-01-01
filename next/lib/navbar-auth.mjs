/**
 * @param {string} url
 * @returns {"login" | "register" | null}
 */
export function authActionForUrl(url) {
  if (typeof url !== "string" || /^https?:\/\//i.test(url)) return null;
  const path = url.split(/[?#]/, 1)[0]
    .replace(/^\/(en|sw)(?=\/|$)/i, "")
    .toLowerCase();
  const pathname = path.startsWith("/") ? path : `/${path}`;
  if (pathname === "/login") return "login";
  if (pathname === "/register" || pathname === "/sign-up") return "register";
  return null;
}
