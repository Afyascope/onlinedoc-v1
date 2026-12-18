import type { Metadata } from "next";
import { Link } from "next-view-transitions";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";
import { localizedPath } from "@/lib/locale-path.mjs";

// Account utility pages have no search value and should never be indexed.
export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function AuthLayout({
  children,
  params: { locale },
}: {
  children: React.ReactNode;
  params: { locale: string };
}) {
  const copy = getPublicUiCopy(locale).legal;

  return (
    <div className="relative min-h-screen bg-surface flex flex-col items-center justify-center px-4 py-12">
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(600px at 50% 30%, rgba(230,244,241,0.65) 0%, transparent 70%)",
        }}
      />
      <div className="relative z-10 flex flex-col items-center w-full">
        <Link href={localizedPath(locale, "/")} className="mb-8 flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-brand flex items-center justify-center text-white font-bold text-sm">
            OD
          </div>
          <span className="text-xl font-bold text-primary font-primary">
            <span className="text-primary">Online</span>
            <span className="text-brand">Doc</span>
          </span>
        </Link>

        <div className="w-full max-w-[420px]">
          {children}
        </div>

        <div className="mt-8 flex items-center gap-6 text-xs text-neutral-400 font-secondary">
          <Link href="/en/privacy-policy" className="transition-colors hover:text-neutral-600">
            {copy.privacyPolicy}
          </Link>
          <Link href="/en/terms-of-service" className="transition-colors hover:text-neutral-600">
            {copy.termsAndConditions}
          </Link>
        </div>
      </div>
    </div>
  );
}
