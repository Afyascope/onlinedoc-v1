import Link from "next/link";
import { localizedPath } from "@/lib/locale-path.mjs";

export function ConsentUnavailable({ locale }: { locale: string }) {
  return (
    <main className="flex min-h-[60vh] items-center justify-center bg-background px-5 py-16 sm:px-8">
      <section
        aria-labelledby="consent-unavailable-title"
        className="w-full max-w-xl rounded-2xl border border-border bg-surface p-8 text-center shadow-sm sm:p-10"
      >
        <p className="mb-3 font-primary text-xs font-bold uppercase tracking-[0.18em] text-brand">
          Patient Consent
        </p>
        <h1
          id="consent-unavailable-title"
          className="font-primary text-2xl font-bold leading-tight tracking-tight text-primary sm:text-3xl"
        >
          Consent document unavailable
        </h1>
        <p className="mt-4 font-secondary text-base leading-7 text-neutral-700">
          The patient consent document could not be loaded right now. No consent can be
          recorded until the document is available. Please try again shortly.
        </p>
        <Link
          href={localizedPath(locale, "/")}
          className="mt-7 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 py-2.5 font-primary text-sm font-semibold text-white transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
        >
          Back to home
        </Link>
      </section>
    </main>
  );
}
