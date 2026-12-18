"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSlugContext } from "@/app/context/SlugContext";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";
import { cn } from "@/lib/utils";
import { i18n, strapiLocaleFor } from "@/i18n.config";

const LOCALE_LABELS: Record<string, string> = {
  en: "English",
  sw: "Kiswahili",
};

const STATIC_LOCALIZED_ROUTES = new Set(["health", "blog", "products", "faq", "contact"]);
const ENGLISH_ONLY_STATIC_ROUTES = new Set(["privacy-policy", "terms-of-service"]);

export function LocaleSwitcher({ currentLocale }: { currentLocale: string }) {
  const { state } = useSlugContext();
  const pathname = usePathname();
  const localizedSlugs =
    state.localizedSlugPath === pathname ? state.localizedSlugs : {};
  const segments = pathname?.split("/") ?? [];
  const staticRoute = segments[2];
  const isEnglishOnly = Boolean(staticRoute && ENGLISH_ONLY_STATIC_ROUTES.has(staticRoute));
  const activeLocale = isEnglishOnly ? "en" : currentLocale;
  const copy = getPublicUiCopy(currentLocale).common;

  const generateLocalizedPath = (targetLocale: (typeof i18n.locales)[number]): string | null => {
    if (!pathname) return `/${targetLocale}`;
    if (isEnglishOnly) {
      if (targetLocale !== "en" || !staticRoute) return null;
      return `/en/${segments.slice(2).filter(Boolean).join("/")}`;
    }
    if (segments.filter(Boolean).length <= 1) return `/${targetLocale}`;

    const localizedSlug = localizedSlugs[strapiLocaleFor(targetLocale)];
    if (localizedSlug !== undefined) {
      if (localizedSlug === "" && segments.filter(Boolean).length <= 1) {
        return `/${targetLocale}`;
      }

      const newSegments = [...segments];
      newSegments[1] = targetLocale;
      newSegments[newSegments.length - 1] = localizedSlug;
      return newSegments.join("/");
    }

    // Static marketing routes exist under both locale prefixes without a
    // per-document slug mapping. Dynamic routes without a localization record
    // remain disabled rather than linking to a missing translation.
    if (staticRoute && STATIC_LOCALIZED_ROUTES.has(staticRoute)) {
      const newSegments = [...segments];
      newSegments[1] = targetLocale;
      return newSegments.join("/");
    }

    return null;
  };

  // Product catalogue entries are single-locale canonical pages.
  if (pathname?.includes("/products/")) return null;

  return (
    <nav aria-label={copy.languageLabel} className="flex items-center">
      <div className="flex items-center gap-1 rounded-full border border-border bg-neutral-50 p-1">
        {i18n.locales.map((locale) => {
          const href = locale === activeLocale
            ? (isEnglishOnly ? generateLocalizedPath(locale) : (pathname || `/${locale}`))
            : generateLocalizedPath(locale);
          const isCurrent = locale === activeLocale;
          const label = LOCALE_LABELS[locale] ?? locale;
          const className = cn(
            "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2",
            href
              ? "text-neutral-600 hover:bg-white hover:text-primary"
              : "cursor-not-allowed text-neutral-400",
            isCurrent && "bg-brand text-white hover:bg-brand hover:text-white",
          );

          return href ? (
            <Link
              key={locale}
              href={href}
              hrefLang={locale}
              lang={locale}
              aria-label={label}
              aria-current={isCurrent ? "page" : undefined}
              className={className}
            >
              <span aria-hidden="true" className="uppercase">{locale}</span>
            </Link>
          ) : (
            <span
              key={locale}
              aria-disabled="true"
              aria-label={`${label} (${copy.languageUnavailable})`}
              className={className}
            >
              <span aria-hidden="true" className="uppercase">{locale}</span>
            </span>
          );
        })}
      </div>
    </nav>
  );
}
