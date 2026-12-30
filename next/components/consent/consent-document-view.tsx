import { formatConsentDate } from "@/lib/consent/format.mjs";
import type { ConsentDocument } from "@/lib/consent/types";
import { ConsentSections, consentSectionAnchor } from "@/components/consent/consent-sections";

export function ConsentDocumentView({
  document,
  locale,
  children,
}: {
  document: ConsentDocument;
  locale: string;
  children?: React.ReactNode;
}) {
  const effectiveDate = formatConsentDate(document.effectiveDate, locale);

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto w-full max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
          <p className="mb-3 font-primary text-xs font-bold uppercase tracking-[0.18em] text-brand">
            Patient Consent
          </p>
          <h1 className="max-w-3xl font-primary text-3xl font-bold leading-tight tracking-tight text-primary sm:text-4xl">
            {document.title}
          </h1>
          <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-3 text-sm">
            <div>
              <dt className="text-neutral-500">Version</dt>
              <dd className="mt-0.5 font-secondary font-semibold text-primary">
                {document.version}
              </dd>
            </div>
            <div>
              <dt className="text-neutral-500">Effective date</dt>
              <dd className="mt-0.5 font-secondary font-semibold text-primary">
                <time dateTime={document.effectiveDate}>{effectiveDate}</time>
              </dd>
            </div>
          </dl>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-5xl gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-12">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <nav
            aria-label="Consent document sections"
            className="rounded-2xl border border-border bg-surface p-5 shadow-sm"
          >
            <p className="mb-3 font-primary text-xs font-bold uppercase tracking-[0.16em] text-neutral-500">
              On this page
            </p>
            <ol className="space-y-1">
              {document.sections.map((section, index) => (
                <li key={section.id}>
                  <a
                    href={`#${consentSectionAnchor(section.heading, index)}`}
                    className="flex gap-2 rounded-lg px-2 py-1.5 text-sm leading-5 text-neutral-600 transition-colors hover:bg-background hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <span
                      aria-hidden="true"
                      className="shrink-0 font-primary text-xs font-semibold tabular-nums text-brand"
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span>{section.heading}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <article className="min-w-0 rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-9 lg:p-10">
          <ConsentSections document={document} />
          {children}
        </article>
      </div>
    </main>
  );
}
