import "server-only";
import crypto from "crypto";
import { headers } from "next/headers";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { consentAcceptances, patientOptionalConsents } from "@/db/schema";
import fetchContentType from "@/lib/strapi/fetchContentType";
import { isPublicLocale, type Locale } from "@/i18n.config";
import {
  CONSENT_CONTENT_TYPE,
  OPTIONAL_PERMISSIONS,
  evaluateConsentGate,
  hashConsentDocument,
  isAcceptanceCurrent,
  isOptionalPermission,
  normalizeConsentDocument,
} from "@/lib/consent/consent.mjs";
import type {
  ActiveConsentDocumentResult,
  ConsentAcceptanceRecord,
  ConsentActionResult,
  ConsentDocument,
  ConsentGateResult,
  OptionalConsentActionResult,
  OptionalConsentState,
} from "@/lib/consent/types";

type ConsentSubject = {
  id: string;
  role?: string | null;
};

function resolveLocale(locale: string | undefined): Locale {
  return locale && isPublicLocale(locale) ? locale : "en";
}

type HeaderReader = {
  get(name: string): string | null;
};

function localeFromPathOrUrl(value: string | null): Locale | null {
  if (!value) return null;
  try {
    const pathname = new URL(value, "http://localhost").pathname;
    const firstSegment = pathname.split("/")[1];
    return firstSegment && isPublicLocale(firstSegment) ? firstSegment : null;
  } catch {
    return null;
  }
}

export function resolveConsentLocaleFromHeaders(requestHeaders: HeaderReader): Locale {
  const explicitLocale = requestHeaders.get("x-locale");
  if (explicitLocale && isPublicLocale(explicitLocale)) return explicitLocale;
  return localeFromPathOrUrl(requestHeaders.get("referer")) ?? "en";
}

export async function getRequestConsentLocale(): Promise<Locale> {
  return resolveConsentLocaleFromHeaders(await headers());
}

export function resolveConsentLocaleFromRequest(request: Request): Locale {
  const queryLocale = new URL(request.url).searchParams.get("locale");
  if (queryLocale && isPublicLocale(queryLocale)) return queryLocale;
  return resolveConsentLocaleFromHeaders(request.headers);
}

export async function loadActiveConsentDocument(
  locale: string,
  options: { fresh?: boolean } = {},
): Promise<ActiveConsentDocumentResult> {
  const publicLocale = resolveLocale(locale);

  try {
    const response = await fetchContentType(
      CONSENT_CONTENT_TYPE,
      {
        filters: { locale: publicLocale, isActive: { $eq: true } },
        populate: "sections",
        sort: "effectiveDate:desc",
        pagination: { limit: 1 },
        status: "published",
      },
      false,
      options.fresh ?? true,
      { throwOnError: true },
    );

    const entry = Array.isArray(response?.data) ? response.data[0] : null;
    const document = entry ? normalizeConsentDocument(entry, publicLocale) : null;
    if (!document) return { status: "unavailable" };
    return { status: "ok", document: document as ConsentDocument };
  } catch (error) {
    console.error(
      "consent.document_unavailable",
      error instanceof Error ? error.message : "Unknown Strapi error",
    );
    return { status: "unavailable" };
  }
}

async function findConsentAcceptance(userId: string, document: ConsentDocument) {
  const rows = await db
    .select()
    .from(consentAcceptances)
    .where(
      and(
        eq(consentAcceptances.patientId, userId),
        eq(consentAcceptances.documentId, document.documentId),
        eq(consentAcceptances.documentVersion, document.version),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function getConsentAcceptance(
  userId: string,
  document: ConsentDocument,
): Promise<ConsentAcceptanceRecord | null> {
  const row = await findConsentAcceptance(userId, document);
  if (!row || !isAcceptanceCurrent(row, document)) return null;
  return {
    id: row.id,
    patientId: row.patientId,
    documentId: row.documentId,
    documentVersion: row.documentVersion,
    locale: row.locale,
    contentHash: row.contentHash,
    acceptedAt: row.acceptedAt,
    status: row.status,
  };
}

export async function getConsentGate(
  user: ConsentSubject,
  locale = "en",
  options: { fresh?: boolean } = {},
): Promise<ConsentGateResult> {
  if (user.role !== "patient") return { state: "accepted" };

  const result = await loadActiveConsentDocument(locale, options);
  if (result.status !== "ok") return { state: "unavailable" };

  const acceptance = await findConsentAcceptance(user.id, result.document);
  return evaluateConsentGate(result, acceptance) as ConsentGateResult;
}

export async function assertPatientConsent(
  user: ConsentSubject,
  locale = "en",
  options: { fresh?: boolean } = {},
) {
  if (user.role !== "patient") return;

  const gate = await getConsentGate(user, locale, options);
  if (gate.state === "accepted") return;
  if (gate.state === "unavailable") {
    throw new Error("Consent document is currently unavailable. Please try again shortly.");
  }
  throw new Error("Accept the Patient Consent and Agreement before using patient features.");
}

export async function recordConsentAcceptance(input: {
  user: ConsentSubject;
  locale: string;
  documentId: string;
  version: string;
}): Promise<ConsentActionResult> {
  if (input.user.role !== "patient") {
    return { success: false, code: "FORBIDDEN", error: "Patient access required." };
  }
  if (!isPublicLocale(input.locale)) {
    return { success: false, code: "INVALID_INPUT", error: "Invalid consent locale." };
  }
  if (!input.documentId || !input.version) {
    return { success: false, code: "INVALID_INPUT", error: "Invalid consent request." };
  }

  const result = await loadActiveConsentDocument(input.locale, { fresh: true });
  if (result.status !== "ok") {
    return {
      success: false,
      code: "CONSENT_UNAVAILABLE",
      error: "The consent document is currently unavailable. Please try again shortly.",
    };
  }

  const document = result.document;
  if (document.documentId !== input.documentId || document.version !== input.version) {
    return {
      success: false,
      code: "CONSENT_VERSION_CHANGED",
      error: "The consent document has changed. Reload the page to review the current version.",
    };
  }

  const contentHash = hashConsentDocument(document);
  const now = new Date();

  await db
    .insert(consentAcceptances)
    .values({
      id: crypto.randomUUID(),
      patientId: input.user.id,
      documentId: document.documentId,
      documentVersion: document.version,
      locale: input.locale,
      contentHash,
      acceptedAt: now,
      status: "accepted",
    })
    .onConflictDoUpdate({
      target: [
        consentAcceptances.patientId,
        consentAcceptances.documentId,
        consentAcceptances.documentVersion,
      ],
      set: {
        locale: input.locale,
        contentHash,
        acceptedAt: now,
        status: "accepted",
      },
    });

  const acceptance = await findConsentAcceptance(input.user.id, document);
  if (!acceptance || !isAcceptanceCurrent(acceptance, document)) {
    return {
      success: false,
      code: "CONSENT_UNAVAILABLE",
      error: "Unable to record consent acceptance. Please try again.",
    };
  }

  return {
    success: true,
    documentId: acceptance.documentId,
    version: acceptance.documentVersion,
    acceptedAt: acceptance.acceptedAt,
  };
}

export async function getOptionalConsentState(
  userId: string,
): Promise<OptionalConsentState[]> {
  const rows = await db
    .select()
    .from(patientOptionalConsents)
    .where(eq(patientOptionalConsents.patientId, userId));

  return OPTIONAL_PERMISSIONS.map((permission: { key: string; label: string }) => {
    const row = rows.find((candidate) => candidate.permission === permission.key);
    return {
      key: permission.key,
      label: permission.label,
      granted: row?.granted ?? false,
      grantedAt: row?.grantedAt ?? null,
      revokedAt: row?.revokedAt ?? null,
    };
  });
}

export async function setOptionalConsent(input: {
  user: ConsentSubject;
  permission: string;
  granted: boolean;
}): Promise<OptionalConsentActionResult> {
  if (input.user.role !== "patient") {
    return { success: false, code: "FORBIDDEN", error: "Patient access required." };
  }
  if (!isOptionalPermission(input.permission) || typeof input.granted !== "boolean") {
    return { success: false, code: "INVALID_INPUT", error: "Invalid optional permission." };
  }

  const now = new Date();
  await db
    .insert(patientOptionalConsents)
    .values({
      id: crypto.randomUUID(),
      patientId: input.user.id,
      permission: input.permission,
      granted: input.granted,
      grantedAt: input.granted ? now : null,
      revokedAt: input.granted ? null : now,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [patientOptionalConsents.patientId, patientOptionalConsents.permission],
      set: {
        granted: input.granted,
        grantedAt: input.granted ? now : sql`${patientOptionalConsents.grantedAt}`,
        revokedAt: input.granted ? null : now,
        updatedAt: now,
      },
    });

  return { success: true, permission: input.permission, granted: input.granted };
}
