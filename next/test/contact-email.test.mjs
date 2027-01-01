import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { getContactRecipient } from "../lib/contact/recipient.mjs";

const root = new URL("../", import.meta.url);
const source = async (path) => readFile(new URL(path, root), "utf8");

test("contact recipient defaults to support@onlinedoc.co.ke and CONTACT_EMAIL overrides it", () => {
  assert.equal(getContactRecipient({}), "support@onlinedoc.co.ke");
  assert.equal(
    getContactRecipient({ CONTACT_EMAIL: "help@onlinedoc.co.ke" }),
    "help@onlinedoc.co.ke",
  );
  assert.equal(
    getContactRecipient({
      CONTACT_EMAIL: "  ",
      EMAIL_REPLY_TO: "other@example.com",
    }),
    "support@onlinedoc.co.ke",
  );
});

test("contact route preserves validation, honeypot, rate limiting, and visitor reply-to", async () => {
  const route = await source("app/api/contact/route.ts");

  assert.match(route, /validateContactInput/);
  assert.match(route, /website/);
  assert.match(route, /emailRateLimit/);
  assert.match(route, /to: getContactRecipient\(\)/);
  assert.match(route, /replyTo: validation\.value\.email/);
  assert.doesNotMatch(route, /EMAIL_REPLY_TO/);
});

test("contact delivery maps failure to HTTP 502 and success to HTTP 200", async () => {
  const route = await source("app/api/contact/route.ts");

  assert.match(route, /if \(!result\.success\)[\s\S]*?status: 502/);
  assert.match(route, /return NextResponse\.json\(\{ success: true \}\)/);
});

test("SMTP errors remain controlled and avoid logging configured credentials", async () => {
  const smtp = await source("lib/email/smtp.ts");
  const send = await source("lib/email/send.ts");

  assert.match(smtp, /SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, and SMTP_PASS are required/);
  assert.match(smtp, /isAuthFailure\(error\)/);
  assert.match(smtp, /isConnectionFailure\(error\)/);
  assert.match(smtp, /smtp\.authentication\.failed/);
  assert.match(smtp, /smtp\.connection\.failed/);
  assert.match(smtp, /delete serialized\.response/);
  assert.match(send, /Invalid recipient email/);
  assert.match(smtp, /pass: Boolean\(pass\)/);
  assert.doesNotMatch(smtp, /password:\s*pass|console\.(?:log|info|error)\([^)]*SMTP_PASS/);
});

test("contact form only shows success after an OK API response", async () => {
  const form = await source("components/contact/contact-form.tsx");

  assert.match(form, /if \(response\.ok\)[\s\S]*?setStatus\("success"\)/);
  assert.match(form, /setFormError\(translateError\("submit"\)\)/);
  assert.match(form, /setStatus\("error"\)/);
});

test("environment example separates the contact destination from SMTP credentials", async () => {
  const environment = await source(".env.example");

  assert.match(environment, /^CONTACT_EMAIL=support@onlinedoc\.co\.ke$/m);
  assert.match(environment, /^EMAIL_REPLY_TO=support@onlinedoc\.co\.ke$/m);
  assert.doesNotMatch(environment, /^NEXT_PUBLIC_.*(?:SMTP|EMAIL_FROM|CONTACT_EMAIL)/m);
});
