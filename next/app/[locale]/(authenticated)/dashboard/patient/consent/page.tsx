import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { ConsentSections } from "@/components/consent/consent-sections";
import { ConsentUnavailable } from "@/components/consent/consent-unavailable";
import { OptionalPermissionsPanel } from "@/components/consent/OptionalPermissionsPanel";
import { auth } from "@/lib/auth";
import { formatConsentDate } from "@/lib/consent/format.mjs";
import {
  getConsentAcceptance,
  getOptionalConsentState,
  loadActiveConsentDocument,
} from "@/lib/consent/server";
import { isValidLocale } from "@/lib/i18n/locale";
import { localizedPath } from "@/lib/locale-path.mjs";
import { getDashboardPath } from "@/lib/clinician-status";

export const metadata: Metadata = {
  title: "Patient Consent",
  robots: { index: false, follow: false },
};

export default async function PatientConsentDashboardPage({
  params,
}: {
  params: { locale: string };
}) {
  if (!isValidLocale(params.locale)) notFound();

  const session = await auth.api.getSession({ headers: await headers() });
  const currentUser = session?.user;
  if (!currentUser) {
    redirect(
      localizedPath(
        params.locale,
        `/login?redirect=${encodeURIComponent("/dashboard/patient/consent")}`,
      ),
    );
  }
  if (currentUser.role !== "patient") {
    redirect(localizedPath(params.locale, getDashboardPath(currentUser as any)));
  }

  const [result, optional] = await Promise.all([
    loadActiveConsentDocument(params.locale),
    getOptionalConsentState(currentUser.id),
  ]);

  if (result.status !== "ok") {
    return <ConsentUnavailable locale={params.locale} />;
  }

  const document = result.document;
  const acceptance = await getConsentAcceptance(currentUser.id, document);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6">
      <header className="rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
        <p className="font-primary text-xs font-bold uppercase tracking-[0.18em] text-brand">
          Patient Consent
        </p>
        <h1 className="mt-2 font-primary text-2xl font-bold leading-tight tracking-tight text-primary sm:text-3xl">
          {document.title}
        </h1>
        <p className="mt-2 font-secondary text-sm leading-6 text-neutral-600">
          Review the current consent agreement and choose your optional permissions.
        </p>
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div>
            <dt className="text-xs text-neutral-500">Version</dt>
            <dd className="mt-0.5 font-secondary font-semibold text-primary">
              {document.version}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-neutral-500">Effective date</dt>
            <dd className="mt-0.5 font-secondary font-semibold text-primary">
              <time dateTime={document.effectiveDate}>
                {formatConsentDate(document.effectiveDate, params.locale)}
              </time>
            </dd>
          </div>
        </dl>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <article className="min-w-0 rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-8">
          <ConsentSections document={document} />
        </article>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {acceptance ? (
            <section
              aria-labelledby="consent-acceptance-title"
              className="rounded-2xl border border-brand/20 bg-brand-50 p-5"
            >
              <h2
                id="consent-acceptance-title"
                className="font-primary text-base font-semibold text-primary"
              >
                Acceptance on record
              </h2>
              <p className="mt-1 font-secondary text-sm leading-6 text-neutral-700">
                You accepted version{" "}
                <span className="font-semibold text-primary">
                  {acceptance.documentVersion}
                </span>{" "}
                on{" "}
                <time dateTime={acceptance.acceptedAt.toISOString()}>
                  {formatConsentDate(
                    acceptance.acceptedAt.toISOString().slice(0, 10),
                    params.locale,
                  )}
                </time>
                .
              </p>
            </section>
          ) : null}

          <OptionalPermissionsPanel permissions={optional} locale={params.locale} />
        </aside>
      </div>
    </div>
  );
}
