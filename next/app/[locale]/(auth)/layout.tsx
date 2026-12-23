import type { Metadata } from "next";
import localFont from "next/font/local";
import { Link } from "next-view-transitions";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";
import { localizedPath } from "@/lib/locale-path.mjs";
import "./auth.css";

// Account utility pages have no search value and should never be indexed.
export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

const geistSans = localFont({
  src: [
    {
      path: "../../fonts/geist-latin-ext.woff2",
      weight: "100 900",
      style: "normal",
    },
    {
      path: "../../fonts/geist-latin.woff2",
      weight: "100 900",
      style: "normal",
    },
  ],
  variable: "--font-geist-sans",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

export default function AuthLayout({
  children,
  params: { locale },
}: {
  children: React.ReactNode;
  params: { locale: string };
}) {
  const copy = getPublicUiCopy(locale).legal;

  return (
    <div
      className={`${geistSans.variable} od-auth flex min-h-[100dvh] flex-col bg-[var(--od-bg)]`}
    >
      <header className="w-full border-b border-[var(--od-border)] bg-[var(--od-surface)]">
        <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center px-5 sm:px-8">
          <Link
            href={localizedPath(locale, "/")}
            aria-label="OnlineDoc Healthcare home"
            className="inline-flex min-h-11 items-center gap-2.5 rounded-[10px] focus-visible:ring-2 focus-visible:ring-[var(--od-brand-hover)] focus-visible:ring-offset-2"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--od-primary)] text-[13px] font-semibold leading-none tracking-[-0.02em] text-white">
              OD
            </span>
            <span className="text-[19px] font-semibold leading-none tracking-[-0.02em] text-[var(--od-primary)]">
              Online<span className="text-[var(--od-brand-hover)]">Doc</span>
            </span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
        <div className="w-full max-w-[420px]">{children}</div>
      </main>

      <footer className="w-full">
        <div className="mx-auto flex w-full max-w-[1120px] flex-wrap items-center justify-center gap-x-6 gap-y-1 px-5 pb-6 pt-2 text-xs leading-[18px] text-[var(--od-muted)] sm:justify-start sm:px-8 sm:pb-8">
          <Link
            href="/en/privacy-policy"
            className="inline-flex min-h-11 items-center px-0.5 underline-offset-4 transition-colors hover:text-[var(--od-primary)] hover:underline"
          >
            {copy.privacyPolicy}
          </Link>
          <Link
            href="/en/terms-of-service"
            className="inline-flex min-h-11 items-center px-0.5 underline-offset-4 transition-colors hover:text-[var(--od-primary)] hover:underline"
          >
            {copy.termsAndConditions}
          </Link>
        </div>
      </footer>
    </div>
  );
}
