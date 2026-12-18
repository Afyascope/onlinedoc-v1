"use client";

import { usePathname } from "next/navigation";
import { getLocaleFromPathname } from "@/lib/locale-path.mjs";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";

export default function MarketingError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const locale = getLocaleFromPathname(pathname || "") || "en";
  const copy = getPublicUiCopy(locale).marketing;

  return (
    <section role="alert" className="mx-auto flex w-full max-w-2xl flex-col items-center px-5 py-24 text-center sm:px-8">
      <h1 className="font-primary text-3xl font-bold leading-tight text-primary md:text-4xl">
        {copy.errorTitle}
      </h1>
      <p className="mt-4 font-secondary text-base leading-relaxed text-neutral-600">
        {copy.errorBody}
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-8 inline-flex items-center justify-center rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
      >
        {copy.tryAgain}
      </button>
    </section>
  );
}
