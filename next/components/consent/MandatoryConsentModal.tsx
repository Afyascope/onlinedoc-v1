"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { IconAlertTriangle, IconLock, IconShieldCheck } from "@tabler/icons-react";
import { acceptPatientConsent } from "@/lib/actions/consent";
import { formatConsentDate } from "@/lib/consent/format.mjs";
import type { ConsentDocument, OptionalConsentState } from "@/lib/consent/types";
import { ConsentSections } from "@/components/consent/consent-sections";
import { OptionalPermissionsPanel } from "@/components/consent/OptionalPermissionsPanel";

type MandatoryConsentModalProps =
  | {
      status: "required";
      document: ConsentDocument;
      permissions: OptionalConsentState[];
      locale: string;
    }
  | { status: "unavailable"; permissions: OptionalConsentState[]; locale: string };

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function MandatoryConsentModal(props: MandatoryConsentModalProps) {
  const { locale } = props;
  const router = useRouter();
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const checkboxId = useId();
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const previousActive = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (event.key !== "Tab") return;

      const dialog = dialogRef.current;
      if (!dialog) return;

      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((element) => element.getClientRects().length > 0);

      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      document.body.style.overflow = previousOverflow;
      previousActive?.focus?.();
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !checked || props.status !== "required") return;

    setSubmitting(true);
    setError(null);

    try {
      const result = await acceptPatientConsent({
        documentId: props.document.documentId,
        version: props.document.version,
        locale,
      });

      if (result.success) {
        router.refresh();
        return;
      }
      setError(result.error);
    } catch {
      setError("We could not record your acceptance. Check your connection and try again.");
    }

    setSubmitting(false);
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-stretch justify-center bg-primary/70 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        className="flex h-dvh w-full flex-col overflow-hidden bg-surface shadow-2xl outline-none sm:h-auto sm:max-h-[90dvh] sm:max-w-2xl sm:rounded-2xl sm:border sm:border-border"
      >
        {props.status === "unavailable" ? (
          <>
            <header className="shrink-0 border-b border-border px-5 py-5 sm:px-7">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning/10 text-warning">
                  <IconAlertTriangle size={22} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-primary text-xs font-bold uppercase tracking-[0.16em] text-brand">
                    Patient Consent
                  </p>
                  <h2
                    id={titleId}
                    className="mt-1 font-primary text-xl font-bold leading-snug tracking-tight text-primary sm:text-2xl"
                  >
                    Consent document unavailable
                  </h2>
                </div>
              </div>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-7">
              <p
                id={descriptionId}
                className="font-secondary text-base leading-7 text-neutral-700"
              >
                The consent document could not be loaded right now. No consent can be recorded
                until the document is available. The patient portal will remain unavailable until
                the current consent agreement can be reviewed and accepted.
              </p>
              <div className="mt-6">
                <OptionalPermissionsPanel permissions={props.permissions} locale={locale} />
              </div>
            </div>

            <div className="shrink-0 border-t border-border px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-brand px-5 py-3 font-primary text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              >
                Try again
              </button>
            </div>
          </>
        ) : (
          <>
            <header className="shrink-0 border-b border-border px-5 py-5 sm:px-7">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand">
                  <IconShieldCheck size={22} aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-primary text-xs font-bold uppercase tracking-[0.16em] text-brand">
                    Patient Consent
                  </p>
                  <h2
                    id={titleId}
                    className="mt-1 font-primary text-xl font-bold leading-snug tracking-tight text-primary sm:text-2xl"
                  >
                    {props.document.title}
                  </h2>
                  <p
                    id={descriptionId}
                    className="mt-2 font-secondary text-sm leading-6 text-neutral-600"
                  >
                    Please read the OnlineDoc Healthcare patient consent agreement before
                    continuing to use the patient portal.
                  </p>
                  <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-neutral-500">
                    <div className="flex gap-1.5">
                      <dt>Version:</dt>
                      <dd className="font-semibold text-primary">{props.document.version}</dd>
                    </div>
                    <div className="flex gap-1.5">
                      <dt>Effective:</dt>
                      <dd className="font-semibold text-primary">
                        <time dateTime={props.document.effectiveDate}>
                          {formatConsentDate(props.document.effectiveDate, locale)}
                        </time>
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </header>

            <div
              role="region"
              aria-label="Consent document"
              tabIndex={0}
              className="min-h-0 flex-1 overflow-y-auto px-5 py-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand sm:px-7"
            >
              <ConsentSections document={props.document} compact />
              <div className="mt-6">
                <OptionalPermissionsPanel permissions={props.permissions} locale={locale} />
              </div>
            </div>

            <form
              onSubmit={handleSubmit}
              className="shrink-0 border-t border-border px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-7"
            >
              {error ? (
                <div
                  role="alert"
                  className="mb-3 flex items-start gap-2 rounded-xl border border-error/25 bg-error/5 px-3 py-2.5 text-sm leading-5 text-error"
                >
                  <IconAlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              ) : null}

              <label
                htmlFor={checkboxId}
                className="flex cursor-pointer items-start gap-3 font-secondary text-sm leading-6 text-neutral-700"
              >
                <input
                  id={checkboxId}
                  type="checkbox"
                  checked={checked}
                  onChange={(event) => setChecked(event.target.checked)}
                  disabled={submitting}
                  className="mt-1 h-5 w-5 shrink-0 cursor-pointer rounded border-neutral-300 accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed"
                />
                <span>
                  I have read and understood the OnlineDoc Healthcare Patient Consent and Data
                  Protection Agreement. I agree to the terms described in this document.
                </span>
              </label>

              <button
                type="submit"
                disabled={!checked || submitting}
                className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-brand px-5 py-3 font-primary text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500"
              >
                {submitting ? "Recording acceptance…" : "Accept and Continue"}
              </button>

              <p className="mt-2 flex items-center justify-center gap-1.5 text-center font-secondary text-xs leading-5 text-neutral-500">
                <IconLock size={14} aria-hidden="true" />
                Your acceptance is recorded securely against your patient account.
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
