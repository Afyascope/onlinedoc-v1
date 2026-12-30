import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const source = (path) => readFile(new URL(path, root), "utf8");

test("normalizes a Strapi v5 consent document in display order", async () => {
  const {
    normalizeConsentDocument,
    CONSENT_CONTENT_TYPE,
  } = await import("../lib/consent/consent.mjs");

  assert.equal(CONSENT_CONTENT_TYPE, "consent-documents");

  const document = normalizeConsentDocument(
    {
      id: 41,
      documentId: "doc_abc123",
      title: " Patient Consent and Agreement ",
      version: " 2.0 ",
      introduction: " Please read this agreement. ",
      effectiveDate: "2026-10-04",
      isActive: true,
      sections: [
        { id: 2, heading: "Data protection", displayOrder: 20, content: [{ type: "paragraph", children: [{ type: "text", text: "Second" }] }] },
        { id: 1, heading: "Introduction", displayOrder: 10, content: "First paragraph.\n\nSecond paragraph." },
      ],
    },
    "en",
  );

  assert.equal(document.documentId, "doc_abc123");
  assert.equal(document.title, "Patient Consent and Agreement");
  assert.equal(document.version, "2.0");
  assert.equal(document.introduction, "Please read this agreement.");
  assert.equal(document.locale, "en");
  assert.equal(document.sections.length, 2);
  assert.equal(document.sections[0].heading, "Introduction");
  assert.equal(document.sections[0].displayOrder, 10);
  assert.deepEqual(document.sections[0].content, [
    { type: "paragraph", children: [{ type: "text", text: "First paragraph." }] },
    { type: "paragraph", children: [{ type: "text", text: "Second paragraph." }] },
  ]);
  assert.equal(document.sections[1].heading, "Data protection");
});

test("rejects incomplete consent documents rather than inventing content", async () => {
  const { normalizeConsentDocument } = await import("../lib/consent/consent.mjs");

  assert.equal(normalizeConsentDocument(null, "en"), null);
  assert.equal(normalizeConsentDocument({ documentId: "doc_1", title: "Title", version: "1", introduction: "Intro", effectiveDate: "2026-10-04", sections: [] }, "en"), null);
  assert.equal(normalizeConsentDocument({ documentId: "doc_1", title: "Title", version: "1", introduction: "Intro", effectiveDate: "not-a-date", sections: [{ heading: "H", content: "C", displayOrder: 0 }] }, "en"), null);
  assert.equal(normalizeConsentDocument({ documentId: "doc_1", title: "Title", version: "", introduction: "Intro", effectiveDate: "2026-10-04", sections: [{ heading: "H", content: "C", displayOrder: 0 }] }, "en"), null);
  assert.equal(normalizeConsentDocument({ documentId: "doc_1", title: "Title", version: "1", introduction: "Intro", effectiveDate: "2026-10-04", sections: [{ heading: "", content: "C", displayOrder: 0 }] }, "en"), null);
});

test("content hash is deterministic and changes with content or version", async () => {
  const { normalizeConsentDocument, hashConsentDocument } = await import("../lib/consent/consent.mjs");

  const base = normalizeConsentDocument({
    documentId: "doc_1",
    title: "Agreement",
    version: "1.0",
    introduction: "Intro",
    effectiveDate: "2026-10-04",
    sections: [
      { id: 1, heading: "One", content: "Body one", displayOrder: 1 },
      { id: 2, heading: "Two", content: "Body two", displayOrder: 2 },
    ],
  }, "en");

  const reordered = normalizeConsentDocument({
    documentId: "doc_1",
    title: "Agreement",
    version: "1.0",
    introduction: "Intro",
    effectiveDate: "2026-10-04",
    sections: [
      { id: 9, heading: "Two", content: "Body two", displayOrder: 2 },
      { id: 8, heading: "One", content: "Body one", displayOrder: 1 },
    ],
  }, "en");

  const changed = normalizeConsentDocument({
    documentId: "doc_1",
    title: "Agreement",
    version: "1.1",
    introduction: "Intro",
    effectiveDate: "2026-10-04",
    sections: [{ id: 1, heading: "One", content: "Body one changed", displayOrder: 1 }],
  }, "en");

  assert.match(hashConsentDocument(base), /^[a-f0-9]{64}$/);
  assert.equal(hashConsentDocument(base), hashConsentDocument(reordered));
  assert.notEqual(hashConsentDocument(base), hashConsentDocument(changed));
});

test("gate accepts only the matching current version and hash of the active document", async () => {
  const {
    evaluateConsentGate,
    hashConsentDocument,
    isAcceptanceCurrent,
  } = await import("../lib/consent/consent.mjs");

  const document = {
    documentId: "doc_1",
    title: "Agreement",
    version: "2.0",
    introduction: "Intro",
    effectiveDate: "2026-10-04",
    locale: "en",
    sections: [{ id: "s1", heading: "One", content: [], displayOrder: 0 }],
  };
  const current = {
    documentId: "doc_1",
    documentVersion: "2.0",
    status: "accepted",
    contentHash: hashConsentDocument(document),
  };

  assert.equal(isAcceptanceCurrent(current, document), true);
  assert.equal(isAcceptanceCurrent({ ...current, documentVersion: "1.0" }, document), false);
  assert.equal(isAcceptanceCurrent({ ...current, documentId: "doc_other" }, document), false);
  assert.equal(isAcceptanceCurrent({ ...current, status: "revoked" }, document), false);
  assert.equal(isAcceptanceCurrent({ ...current, contentHash: "stale" }, document), false);
  assert.deepEqual(evaluateConsentGate({ status: "ok", document }, current), { state: "accepted" });
  assert.deepEqual(
    evaluateConsentGate({ status: "ok", document }, { ...current, contentHash: "stale" }),
    { state: "required", document },
  );
  assert.deepEqual(evaluateConsentGate({ status: "ok", document }, null), { state: "required", document });
  assert.deepEqual(evaluateConsentGate({ status: "unavailable" }, current), { state: "unavailable" });
});

test("optional permissions are an explicit allowlist", async () => {
  const { OPTIONAL_PERMISSIONS, isOptionalPermission } = await import("../lib/consent/consent.mjs");

  assert.ok(OPTIONAL_PERMISSIONS.length >= 2);
  for (const permission of OPTIONAL_PERMISSIONS) {
    assert.equal(isOptionalPermission(permission.key), true);
  }
  assert.equal(isOptionalPermission("marketing_sale"), false);
  assert.equal(isOptionalPermission(""), false);
  assert.equal(isOptionalPermission(null), false);
});

test("consent schema, forward migration and Strapi content type are present", async () => {
  const [schema, migration, journal, component, contentType] = await Promise.all([
    source("db/schema.ts"),
    source("drizzle/0006_consent_acceptances.sql"),
    source("drizzle/meta/_journal.json"),
    source("../strapi/src/components/shared/consent-section.json"),
    source("../strapi/src/api/consent-document/content-types/consent-document/schema.json"),
  ]);

  assert.match(schema, /export const consentAcceptances = pgTable\("consent_acceptances"/);
  assert.match(
    schema,
    /uniqueIndex\("consent_acceptances_patient_document_version_idx"\)\.on\(table\.patientId, table\.documentId, table\.documentVersion\)/,
  );
  assert.match(schema, /export const patientOptionalConsents = pgTable\("patient_optional_consents"/);
  assert.match(migration, /CREATE TABLE "consent_acceptances"/);
  assert.match(
    migration,
    /CREATE UNIQUE INDEX "consent_acceptances_patient_document_version_idx" ON "consent_acceptances" USING btree \("patient_id","document_id","document_version"\)/,
  );
  assert.match(journal, /"tag": "0006_consent_acceptances"/);

  const componentSchema = JSON.parse(component);
  assert.deepEqual(Object.keys(componentSchema.attributes).sort(), ["content", "displayOrder", "heading"]);
  assert.equal(componentSchema.attributes.content.type, "blocks");

  const typeSchema = JSON.parse(contentType);
  assert.equal(typeSchema.kind, "collectionType");
  assert.equal(typeSchema.options.draftAndPublish, true);
  assert.equal(typeSchema.pluginOptions.i18n.localized, true);
  for (const field of ["title", "version", "introduction", "sections", "effectiveDate", "isActive"]) {
    assert.ok(typeSchema.attributes[field], `missing attribute ${field}`);
  }
  assert.equal(typeSchema.attributes.sections.component, "shared.consent-section");
});
