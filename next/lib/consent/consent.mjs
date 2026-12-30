import { createHash } from "node:crypto";

export const CONSENT_CONTENT_TYPE = "consent-documents";

export const OPTIONAL_PERMISSIONS = Object.freeze([
  Object.freeze({ key: "care_reminders", label: "Appointment and medication reminders" }),
  Object.freeze({ key: "service_updates", label: "Service updates and announcements" }),
]);

export function isOptionalPermission(value) {
  return (
    typeof value === "string" &&
    OPTIONAL_PERMISSIONS.some((permission) => permission.key === value)
  );
}

function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function normalizeDate(value) {
  if (typeof value !== "string") return null;
  const dateOnly = value.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) return null;
  const parsed = new Date(`${dateOnly}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== dateOnly) {
    return null;
  }
  return dateOnly;
}

function normalizeContent(value) {
  if (Array.isArray(value) && value.length > 0) return value;
  if (typeof value !== "string") return [];

  const paragraphs = value
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return paragraphs.map((paragraph) => ({
    type: "paragraph",
    children: paragraph.split("\n").flatMap((line, index) => {
      const children = [{ type: "text", text: line }];
      if (index < paragraph.split("\n").length - 1) {
        children.push({ type: "text", text: "\n" });
      }
      return children;
    }),
  }));
}

export function normalizeConsentDocument(input, locale = "en") {
  if (!input || typeof input !== "object") return null;

  const documentId = nonEmptyString(input.documentId);
  const title = nonEmptyString(input.title);
  const version = nonEmptyString(input.version);
  const introduction = nonEmptyString(input.introduction);
  const effectiveDate = normalizeDate(input.effectiveDate);
  if (!documentId || !title || !version || !introduction || !effectiveDate) {
    return null;
  }

  if (!Array.isArray(input.sections) || input.sections.length === 0) return null;

  const sections = [];
  for (let index = 0; index < input.sections.length; index += 1) {
    const section = input.sections[index];
    if (!section || typeof section !== "object") return null;

    const heading = nonEmptyString(section.heading);
    const content = normalizeContent(section.content);
    if (!heading || content.length === 0) return null;

    const order = Number(section.displayOrder);
    sections.push({
      id: String(section.id ?? `${documentId}-${index}`),
      heading,
      content,
      displayOrder: Number.isFinite(order) ? order : 0,
      originalIndex: index,
    });
  }

  sections.sort(
    (left, right) =>
      left.displayOrder - right.displayOrder || left.originalIndex - right.originalIndex,
  );

  return {
    documentId,
    title,
    version,
    locale,
    introduction,
    effectiveDate,
    sections: sections.map(({ originalIndex: _originalIndex, ...section }) => section),
  };
}

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .reduce((result, key) => {
        result[key] = stableValue(value[key]);
        return result;
      }, {});
  }
  return value;
}

export function canonicalConsentPayload(document) {
  return JSON.stringify(
    stableValue({
      documentId: document.documentId,
      version: document.version,
      effectiveDate: document.effectiveDate,
      title: document.title,
      introduction: document.introduction,
      sections: document.sections.map((section) => ({
        heading: section.heading,
        content: section.content,
        displayOrder: section.displayOrder,
      })),
    }),
  );
}

export function hashConsentDocument(document) {
  return createHash("sha256").update(canonicalConsentPayload(document)).digest("hex");
}

export function isAcceptanceCurrent(acceptance, document) {
  if (!acceptance || !document) return false;
  return Boolean(
    acceptance.status === "accepted" &&
      acceptance.documentId === document.documentId &&
      acceptance.documentVersion === document.version &&
      acceptance.contentHash === hashConsentDocument(document),
  );
}

export function evaluateConsentGate(result, acceptance) {
  if (!result || result.status !== "ok" || !result.document) {
    return { state: "unavailable" };
  }
  if (isAcceptanceCurrent(acceptance, result.document)) {
    return { state: "accepted" };
  }
  return { state: "required", document: result.document };
}

export { formatConsentDate } from "./format.mjs";
