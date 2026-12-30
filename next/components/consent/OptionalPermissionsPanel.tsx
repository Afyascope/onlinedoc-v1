"use client";

import { useState } from "react";
import { IconAlertTriangle } from "@tabler/icons-react";
import { setPatientOptionalConsent } from "@/lib/actions/consent";
import type { OptionalConsentState } from "@/lib/consent/types";

export function OptionalPermissionsPanel({
  permissions,
  locale,
}: {
  permissions: OptionalConsentState[];
  locale: string;
}) {
  const [items, setItems] = useState(permissions);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggle(permission: string, granted: boolean) {
    setPending(permission);
    setError(null);

    try {
      const result = await setPatientOptionalConsent({ permission, granted, locale });
      if (result.success) {
        setItems((current) =>
          current.map((item) =>
            item.key === permission
              ? {
                  ...item,
                  granted,
                  grantedAt: granted ? new Date() : item.grantedAt,
                  revokedAt: granted ? null : new Date(),
                }
              : item,
          ),
        );
      } else {
        setError(result.error);
      }
    } catch {
      setError("We could not update this optional permission. Please try again.");
    }

    setPending(null);
  }

  return (
    <section
      aria-labelledby="optional-permissions-title"
      className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8"
    >
      <h2
        id="optional-permissions-title"
        className="font-primary text-xl font-semibold tracking-tight text-primary"
      >
        Optional permissions
      </h2>
      <p className="mt-2 font-secondary text-sm leading-6 text-neutral-600">
        These optional permissions are separate from the mandatory patient consent agreement. They
        are off by default and you can turn them on or off at any time.
      </p>

      {error ? (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-xl border border-error/25 bg-error/5 px-3 py-2.5 text-sm leading-5 text-error"
        >
          <IconAlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      ) : null}

      <fieldset className="mt-5 space-y-3">
        <legend className="sr-only">Optional permissions</legend>
        {items.map((item) => {
          const inputId = `optional-permission-${item.key}`;
          const isPending = pending === item.key;

          return (
            <div
              key={item.key}
              className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background/60 px-4 py-3"
            >
              <label
                htmlFor={inputId}
                className="flex cursor-pointer items-start gap-3 font-secondary text-sm leading-6 text-neutral-700"
              >
                <input
                  id={inputId}
                  type="checkbox"
                  checked={item.granted}
                  disabled={isPending}
                  onChange={(event) => toggle(item.key, event.target.checked)}
                  className="mt-1 h-5 w-5 shrink-0 cursor-pointer rounded border-neutral-300 accent-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed"
                />
                <span>{item.label}</span>
              </label>
              <span
                className={`shrink-0 font-primary text-xs font-semibold uppercase tracking-wide ${
                  item.granted ? "text-brand" : "text-neutral-500"
                }`}
              >
                {isPending ? "Saving…" : item.granted ? "On" : "Off"}
              </span>
            </div>
          );
        })}
      </fieldset>
    </section>
  );
}
