import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";
import { authActionForUrl } from "../lib/navbar-auth.mjs";

const root = new URL("../", import.meta.url);
const source = async (path) => readFile(new URL(path, root), "utf8");

test("navbar auth action links are localized and do not treat external pages as auth routes", () => {
  assert.equal(authActionForUrl("/login"), "login");
  assert.equal(authActionForUrl("login"), "login");
  assert.equal(authActionForUrl("/sw/register?redirect=%2Fdashboard"), "register");
  assert.equal(authActionForUrl("/sign-up"), "register");
  assert.equal(authActionForUrl("https://example.com/login"), null);
  assert.equal(authActionForUrl("/contact"), null);
});

test("navbar waits for Better Auth before rendering signed-out controls", async () => {
  const desktop = await source("components/navbar/auth-navigation.tsx");
  const mobile = await source("components/navbar/mobile-navbar.tsx");

  assert.match(desktop, /useNavbarAuth\(locale/);
  assert.match(desktop, /isLoading \? \(/);
  assert.match(desktop, /copy\.login/);
  assert.match(desktop, /copy\.register/);
  assert.match(mobile, /useNavbarAuth\(locale/);
  assert.match(mobile, /isLoading \? \(/);
  assert.match(mobile, /copy\.login/);
  assert.match(mobile, /copy\.register/);
});

test("account navigation uses the existing role destinations and dashboard routes", async () => {
  const dashboardPaths = await source("lib/clinician-status.ts");
  const hook = await source("components/navbar/use-navbar-auth.ts");

  assert.match(hook, /getDashboardPath\(user\)/);
  assert.match(dashboardPaths, /role === "admin"[\s\S]*?\/dashboard\/admin/);
  assert.match(dashboardPaths, /role === "clinician"[\s\S]*?\/dashboard\/clinician/);
  assert.match(dashboardPaths, /return "\/dashboard\/patient"/);

  for (const path of [
    "app/[locale]/(authenticated)/dashboard/admin/page.tsx",
    "app/[locale]/(authenticated)/dashboard/clinician/page.tsx",
    "app/[locale]/(authenticated)/dashboard/patient/page.tsx",
  ]) {
    await stat(new URL(path, root));
  }
});

test("desktop and mobile account controls show identity, dashboard, and sign out", async () => {
  const desktop = await source("components/navbar/auth-navigation.tsx");
  const mobile = await source("components/navbar/mobile-navbar.tsx");

  for (const navigation of [desktop, mobile]) {
    assert.match(navigation, /user\.name/);
    assert.match(navigation, /user\.email/);
    assert.match(navigation, /dashboardHref/);
    assert.match(navigation, /copy\.signOut/);
    assert.match(navigation, /isSigningOut/);
    assert.match(navigation, /signOutError/);
  }
});

test("sign out uses the existing logout, handles errors, and revalidates the public route", async () => {
  const hook = await source("components/navbar/use-navbar-auth.ts");
  const context = await source("context/auth-context.tsx");
  const desktop = await source("components/navbar/auth-navigation.tsx");

  assert.match(hook, /await logout\(\)/);
  assert.match(hook, /catch \{/);
  assert.match(hook, /router\.replace\(localizedPath\(locale, "\/"\)\)/);
  assert.match(hook, /router\.refresh\(\)/);
  assert.match(hook, /signingOutRef\.current/);
  assert.match(context, /const \{ error \} = await authClient\.signOut\(\)/);
  assert.match(desktop, /Escape/);
  assert.match(desktop, /pointerdown/);
  assert.match(desktop, /ArrowDown/);
});

test("mobile auth controls keep the existing dialog and close after auth navigation", async () => {
  const mobile = await source("components/navbar/mobile-navbar.tsx");

  assert.match(mobile, /role="dialog"/);
  assert.match(mobile, /aria-modal="true"/);
  assert.match(mobile, /Escape/);
  assert.match(mobile, /overflow\s*=\s*"hidden"/);
  assert.match(mobile, /onClick=\{closeMenu\}/);
});
