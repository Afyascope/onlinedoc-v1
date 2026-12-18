"use client";

import { usePathname } from "next/navigation";
import { getLocaleFromPathname } from "@/lib/locale-path.mjs";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";

export default function MarketingLoading() {
  const pathname = usePathname();
  const locale = getLocaleFromPathname(pathname || "") || "en";
  const copy = getPublicUiCopy(locale).marketing;

  return (
    <div role="status" aria-live="polite" className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 md:py-24">
      <span className="sr-only">{copy.loading}</span>
      <div aria-hidden="true" className="animate-pulse space-y-6">
        <div className="h-4 w-28 rounded bg-brand/15" />
        <div className="h-12 w-full max-w-2xl rounded-xl bg-neutral-200" />
        <div className="h-5 w-full max-w-xl rounded bg-neutral-100" />
        <div className="grid gap-6 pt-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="h-64 rounded-2xl border border-border bg-white" />
          <div className="h-64 rounded-2xl border border-border bg-white" />
          <div className="h-64 rounded-2xl border border-border bg-white" />
        </div>
      </div>
    </div>
  );
}
