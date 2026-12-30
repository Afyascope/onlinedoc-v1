export type ConsentBlock = Record<string, unknown>;

export type ConsentSection = {
  id: string;
  heading: string;
  content: ConsentBlock[];
  displayOrder: number;
};

export type ConsentDocument = {
  documentId: string;
  title: string;
  version: string;
  locale: string;
  introduction: string;
  effectiveDate: string;
  sections: ConsentSection[];
};

export type ActiveConsentDocumentResult =
  | { status: "ok"; document: ConsentDocument }
  | { status: "unavailable" };

export type ConsentGateResult =
  | { state: "accepted" }
  | { state: "required"; document: ConsentDocument }
  | { state: "unavailable" };

export type ConsentAcceptanceRecord = {
  id: string;
  patientId: string;
  documentId: string;
  documentVersion: string;
  locale: string;
  contentHash: string;
  acceptedAt: Date;
  status: string;
};

export type OptionalConsentPermission = {
  key: string;
  label: string;
};

export type OptionalConsentState = OptionalConsentPermission & {
  granted: boolean;
  grantedAt: Date | null;
  revokedAt: Date | null;
};

export type ConsentActionResult =
  | { success: true; documentId: string; version: string; acceptedAt: Date }
  | {
      success: false;
      code:
        | "UNAUTHENTICATED"
        | "FORBIDDEN"
        | "PROFILE_INCOMPLETE"
        | "INVALID_INPUT"
        | "CONSENT_UNAVAILABLE"
        | "CONSENT_VERSION_CHANGED"
        | "CONSENT_REQUIRED";
      error: string;
    };

export type OptionalConsentActionResult =
  | { success: true; permission: string; granted: boolean }
  | {
      success: false;
      code:
        | "UNAUTHENTICATED"
        | "FORBIDDEN"
        | "PROFILE_INCOMPLETE"
        | "INVALID_INPUT"
        | "CONSENT_UNAVAILABLE"
        | "CONSENT_REQUIRED";
      error: string;
    };
