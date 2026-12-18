import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/container";
import { ContactForm } from "@/components/contact/contact-form";
import { i18n } from "@/i18n.config";
import { isValidLocale } from "@/lib/i18n/locale";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";
import { routeAlternates } from "@/lib/seo/alternates";
import { generateMetadataObject } from "@/lib/shared/metadata";
import fetchContentType from "@/lib/strapi/fetchContentType";

async function fetchContactPage(locale: string) {
  return fetchContentType(
    "pages",
    {
      filters: { slug: "contact", locale },
      populate: {
        seo: { populate: ["metaImage"] },
        localizations: { fields: ["slug", "locale"] },
        dynamic_zone: { populate: "*" },
      },
    },
    true,
  );
}

function zoneText(page: any, field: "heading" | "sub_heading"): string | undefined {
  const zone = Array.isArray(page?.dynamic_zone) ? page.dynamic_zone : [];
  for (const block of zone) {
    const value = block?.[field];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return undefined;
}

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  if (!isValidLocale(params.locale)) return {};

  const contactPage = await fetchContactPage(params.locale);
  const copy = getPublicUiCopy(params.locale).contact;
  const alternates = routeAlternates(
    locale => `/${locale}/contact`,
    params.locale,
    i18n.locales,
  );

  return generateMetadataObject(contactPage?.seo, {
    locale: params.locale,
    alternates,
    fallbackTitle: copy.heading,
    fallbackDescription: copy.subheading,
  });
}

export default async function ContactPage({ params }: { params: { locale: string } }) {
  if (!isValidLocale(params.locale)) notFound();

  const contactPage = await fetchContactPage(params.locale);
  const copy = getPublicUiCopy(params.locale).contact;
  const heading = zoneText(contactPage, "heading") || copy.heading;
  const subheading = zoneText(contactPage, "sub_heading") || copy.subheading;

  return (
    <main className="bg-surface pb-16 pt-10 sm:pb-24 sm:pt-14">
      <Container>
        <header className="max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">{copy.eyebrow}</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight text-primary sm:text-5xl">{heading}</h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-neutral-600 sm:text-lg">{subheading}</p>
        </header>

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <ContactForm locale={params.locale} />

          <aside className="space-y-4" aria-label={copy.emergencyTitle}>
            <div className="rounded-2xl border border-accent/20 bg-red-50 p-5">
              <h2 className="text-base font-bold text-primary">{copy.emergencyTitle}</h2>
              <p className="mt-2 text-sm leading-6 text-neutral-700">{copy.emergencyBody}</p>
            </div>
            <div className="rounded-2xl border border-border bg-neutral-50 p-5">
              <Link
                href={`/${params.locale}/faq`}
                className="text-sm font-semibold text-brand underline underline-offset-4 hover:text-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
              >
                {copy.faqLink}
              </Link>
            </div>
          </aside>
        </div>
      </Container>
    </main>
  );
}
