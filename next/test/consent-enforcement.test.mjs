import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const source = (path) => readFile(new URL(path, root), "utf8");

test("patient layout gates after profile completion and uses the non-dismissable consent modal", async () => {
  const layout = await source("app/[locale]/(authenticated)/dashboard/patient/layout.tsx");
  const profileIndex = layout.indexOf("isPatientProfileComplete");
  const gateIndex = layout.indexOf("getConsentGate");
  assert.ok(profileIndex > -1 && gateIndex > profileIndex, "consent gate must run after profile completeness");
  assert.match(layout, /getConsentGate\(currentUser, params\.locale, \{ fresh: true \}\)/);
  assert.match(layout, /consentGate\.state === "accepted"/);
  assert.match(layout, /consentGate\.state === "unavailable"/);
  assert.match(layout, /<MandatoryConsentModal\s+status="unavailable"/);
  assert.match(layout, /status="required"\s+document=\{consentGate\.document\}/);
  assert.match(layout, /getOptionalConsentState\(currentUser\.id\)/);
  assert.match(layout, /permissions=\{optionalPermissions\}/);
});

test("mandatory consent modal is non-dismissable and uses the required copy", async () => {
  const modal = await source("components/consent/MandatoryConsentModal.tsx");
  assert.match(modal, /role="dialog"/);
  assert.match(modal, /aria-modal="true"/);
  assert.match(modal, /aria-labelledby=\{titleId\}/);
  assert.match(modal, /aria-describedby=\{descriptionId\}/);
  assert.match(modal, /Please read the OnlineDoc Healthcare patient consent agreement before\s+continuing to use the patient portal\./);
  assert.match(modal, /I have read and understood the OnlineDoc Healthcare Patient Consent and Data\s+Protection Agreement\. I agree to the terms described in this document\./);
  assert.match(modal, /Accept and Continue/);
  assert.match(modal, /useState\(false\)/);
  assert.match(modal, /disabled=\{!checked \|\| submitting\}/);
  assert.match(modal, /event\.key === "Escape"[\s\S]*?event\.preventDefault\(\)/);
  assert.doesNotMatch(modal, /onClick=\{[^}]*onClose|onClose=|onDismiss=/);
  assert.doesNotMatch(modal, /onClick=\{\(\) => window\.location\.reload\(\)\}[\s\S]*status === "required"/);
  assert.match(modal, /acceptPatientConsent\(\{/);
  assert.match(modal, /router\.refresh\(\)/);
  assert.match(modal, /<OptionalPermissionsPanel permissions=\{props\.permissions\} locale=\{locale\} \/>/);
});

test("patient server actions and protected API routes enforce consent after profile checks", async () => {
  const actionFiles = [
    "lib/actions/appointments.ts",
    "lib/actions/consultations.ts",
    "lib/actions/orders.ts",
    "lib/actions/payments.ts",
    "lib/actions/downloads.ts",
    "lib/actions/notifications.ts",
  ];

  let requestCount = 0;
  for (const path of actionFiles) {
    const text = await source(path);
    const profileIndex = text.indexOf("hasCompletedPatientProfile");
    const consentIndex = text.indexOf("assertPatientConsent");
    assert.ok(profileIndex > -1, `${path} lacks profile guard`);
    assert.ok(consentIndex > profileIndex, `${path} must enforce consent after profile completeness`);
    const matches = text.match(/assertPatientConsent\(session\.user, await getRequestConsentLocale\(\)\)/g) ?? [];
    requestCount += matches.length;
  }
  assert.ok(
    requestCount >= actionFiles.length,
    "each patient action module must call assertPatientConsent with the request locale",
  );

  const apiFiles = [
    "app/api/download/[orderItemId]/route.ts",
    "app/api/documents/consultation/[id]/[type]/route.ts",
  ];
  for (const path of apiFiles) {
    const text = await source(path);
    assert.match(
      text,
      /assertPatientConsent\(session\.user, resolveConsentLocaleFromRequest\(request\)\)/,
      `${path} lacks locale-aware consent enforcement`,
    );
    assert.match(text, /status: 403/, `${path} must deny access with 403`);
  }
  const uploadAuthorization = await source("lib/patient-files/authorize-patient.ts");
  assert.match(
    uploadAuthorization,
    /assertPatientConsent\(session\.user, resolveConsentLocaleFromRequest\(request\)\)/,
    "patient upload operations must retain locale-aware consent enforcement",
  );
  assert.match(uploadAuthorization, /status: 403/);
});

test("consent acceptance upserts by document identity and optional permissions stay independent", async () => {
  const server = await source("lib/consent/server.ts");

  assert.match(
    server,
    /onConflictDoUpdate\(\{[\s\S]*?target: \[[\s\S]*?consentAcceptances\.patientId,[\s\S]*?consentAcceptances\.documentId,[\s\S]*?consentAcceptances\.documentVersion,/,
  );
  assert.match(server, /isAcceptanceCurrent\(acceptance, document\)/);
  assert.match(server, /resolveConsentLocaleFromRequest\(request: Request\)/);
  assert.match(server, /requestHeaders\.get\("x-locale"\)/);

  const optionalStart = server.indexOf("export async function setOptionalConsent");
  assert.ok(optionalStart > -1);
  const optionalSection = server.slice(optionalStart);
  assert.doesNotMatch(optionalSection, /getConsentGate|CONSENT_REQUIRED/);
  assert.match(optionalSection, /onConflictDoUpdate\(\{/);
});

test("acceptance action records consent without being blocked by the mandatory gate", async () => {
  const action = await source("lib/actions/consent.ts");
  assert.match(action, /recordConsentAcceptance/);
  assert.match(action, /auth\.api\.getSession/);
  assert.match(action, /hasCompletedPatientProfile/);
  assert.doesNotMatch(action, /assertPatientConsent/);
});

test("public and patient consent surfaces are wired with unavailable handling and optional permissions", async () => {
  const publicPage = await source("app/[locale]/(marketing)/consent/page.tsx");
  assert.match(publicPage, /loadActiveConsentDocument\(params\.locale\)/);
  assert.match(publicPage, /<ConsentUnavailable locale=\{params\.locale\} \/>/);
  assert.match(publicPage, /<ConsentDocumentView document=\{result\.document\} locale=\{params\.locale\}>/);
  assert.doesNotMatch(publicPage, /acceptPatientConsent/);

  const dashboardPage = await source(
    "app/[locale]/(authenticated)/dashboard/patient/consent/page.tsx",
  );
  assert.match(dashboardPage, /getConsentAcceptance\(currentUser\.id, document\)/);
  assert.match(dashboardPage, /<OptionalPermissionsPanel permissions=\{optional\} locale=\{params\.locale\} \/>/);
  assert.match(dashboardPage, /robots: \{ index: false, follow: false \}/);

  const optionalPanel = await source("components/consent/OptionalPermissionsPanel.tsx");
  assert.match(optionalPanel, /setPatientOptionalConsent/);
  assert.match(optionalPanel, /off by default/);

  const sidebar = await source("components/dashboard/Sidebar.tsx");
  assert.match(sidebar, /label: "Consent", href: "\/dashboard\/patient\/consent"/);

  const footer = await source("components/footer.tsx");
  assert.match(footer, /Patient Consent/);
  assert.match(footer, /label === "patient consent"[\s\S]*?\/consent/);

  const downloadButton = await source("components/marketplace/DownloadButton.tsx");
  assert.match(downloadButton, /\/api\/download\/\$\{orderItemId\}\?locale=\$\{locale\}/);
  const uploader = await source("components/upload/FileUploader.tsx");
  assert.match(uploader, /\/api\/upload\?locale=\$\{encodeURIComponent\(locale\)\}/);
});

test("unavailable state presents an explicit non-dismissable blocker", async () => {
  const modal = await source("components/consent/MandatoryConsentModal.tsx");
  assert.match(modal, /Consent document unavailable/);
  assert.match(modal, /No consent can be recorded/);
  assert.match(modal, /Try again/);
  assert.match(modal, /window\.location\.reload\(\)/);

  const unavailable = await source("components/consent/consent-unavailable.tsx");
  assert.match(unavailable, /Consent document unavailable/);
  assert.match(unavailable, /No consent can be\s+recorded/);
});
