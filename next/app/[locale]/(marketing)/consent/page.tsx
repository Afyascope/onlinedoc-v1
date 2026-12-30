import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ConsentDocumentView } from "@/components/consent/consent-document-view";
import { ConsentUnavailable } from "@/components/consent/consent-unavailable";
import { loadActiveConsentDocument } from "@/lib/consent/server";
import { isValidLocale } from "@/lib/i18n/locale";
import { localizedPath } from "@/lib/locale-path.mjs";
import { absoluteUrl, openGraphLocale } from "@/lib/seo/alternates";

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  if (!isValidLocale(params.locale)) return {};

  const result = await loadActiveConsentDocument(params.locale);
  const title = result.status === "ok" ? result.document.title : "Patient Consent";
  const description =
    "Read the OnlineDoc Healthcare patient consent and data protection agreement.";
  const canonical = absoluteUrl(`/${params.locale}/consent`);

  return {
    title,
    description,
    robots:
      result.status === "ok"
        ? { index: true, follow: true }
        : { index: false, follow: true },
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: "OnlineDoc Healthcare",
      type: "article",
      locale: openGraphLocale(params.locale),
      images: [
        {
          url: absoluteUrl("/og-default.png"),
          width: 1200,
          height: 630,
          alt: "OnlineDoc Healthcare",
        },
      ],
    },
  };
}

export default async function PatientConsentPage({
  params,
}: {
  params: { locale: string };
}) {
  if (!isValidLocale(params.locale)) notFound();

  const result = await loadActiveConsentDocument(params.locale);
  if (result.status !== "ok") {
    return <ConsentUnavailable locale={params.locale} />;
  }

  return (
    <ConsentDocumentView document={result.document} locale={params.locale}>
      <div className="mt-10 border-t border-border pt-6">
        <p className="font-secondary text-sm leading-6 text-neutral-600">
          Already have an OnlineDoc patient account?{" "}
          <Link
            href={localizedPath(params.locale, "/login")}
            className="font-medium text-brand underline underline-offset-4 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            Sign in
          </Link>{" "}
          to review and accept this agreement in the patient portal.
        </p>
      </div>
    </ConsentDocumentView>
  );
}
