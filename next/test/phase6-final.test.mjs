import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const source = async (path) => readFile(new URL(path, root), "utf8");

test("public and account surfaces use the canonical palette and no placeholder contact links", async () => {
  const files = await Promise.all([
    source("app/[locale]/(auth)/layout.tsx"),
    source("components/auth/LoginForm.tsx"),
    source("components/auth/RegisterForm.tsx"),
    source("components/register.tsx"),
    source("components/dynamic-zone/pricing.tsx"),
    source("components/dynamic-zone/cta.tsx"),
  ]);

  for (const file of files) {
    assert.doesNotMatch(file, /#E0FCFF|#F8FAFC|rgba\(224,252,255|wa\.me\/254700000000/);
  }
});

test("auth layout localizes legal links and keeps the locale-aware home path", async () => {
  const layout = await source("app/[locale]/(auth)/layout.tsx");
  const ui = await source("lib/i18n/public-ui.ts");

  assert.match(layout, /getPublicUiCopy\(locale\)\.legal/);
  assert.match(layout, /localizedPath\(locale, "\/"\)/);
  assert.match(layout, /copy\.privacyPolicy/);
  assert.match(layout, /copy\.termsAndConditions/);
  assert.match(ui, /privacyPolicy: "Privacy Policy"/);
  assert.match(ui, /privacyPolicy: "Sera ya Faragha"/);
});

test("protected upload previews stay same-origin and expose a keyboard-visible remove action", async () => {
  const uploader = await source("components/upload/FileUploader.tsx");

  assert.match(uploader, /import Image from "next\/image"/);
  assert.match(uploader, /\/api\/consultation-files\/\$\{encodeURIComponent\(f\.id\)\}/);
  assert.match(uploader, /aria-label=\{`Remove attachment \$\{index \+ 1\}: \$\{f\.fileName\}`\}/);
  assert.match(uploader, /focus-visible:opacity-100/);
});

test("final client hooks and ref cleanup avoid stale values", async () => {
  const catalog = await source("app/[locale]/(marketing)/products/catalog.tsx");
  const mobile = await source("components/navbar/mobile-navbar.tsx");

  assert.match(catalog, /const purchasable = useMemo\(\(\) => products \|\| \[\], \[products\]\)/);
  assert.match(mobile, /const trigger = triggerRef\.current/);
  assert.match(mobile, /trigger\?\.focus\(\)/);
  assert.doesNotMatch(mobile, /triggerRef\.current\?\.focus\(\);/);
});

test("email templates document why their email head element bypasses Next lint", async () => {
  const template = await source("lib/email/templates/BaseTemplate.tsx");

  assert.match(template, /eslint-disable @next\/next\/no-head-element/);
  assert.match(template, /<head>/);
});
