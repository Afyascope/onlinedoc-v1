import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/container";
import { i18n, isPublicLocale, publicLocaleFor, type Locale } from "@/i18n.config";
import { isValidLocale } from "@/lib/i18n/locale";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";
import { FaqPageSchema } from "@/components/seo/json-ld";
import { absoluteUrl, routeAlternates } from "@/lib/seo/alternates";
import { generateMetadataObject } from "@/lib/shared/metadata";
import fetchContentType from "@/lib/strapi/fetchContentType";

async function fetchFaqs(locale: string): Promise<any[]> {
  const response = await fetchContentType("faqs", {
    filters: { locale },
    sort: ["createdAt:asc"],
  });
  const data = response?.data;
  return Array.isArray(data) ? data : data ? [data] : [];
}

async function fetchFaqPage(locale: string) {
  return fetchContentType(
    "pages",
    {
      filters: { slug: "faq", locale },
      populate: {
        seo: { populate: ["metaImage"] },
        localizations: { fields: ["slug", "locale"] },
        dynamic_zone: { populate: "*" },
      },
    },
    true,
  );
}

async function availableFaqLocales(currentLocale: Locale, currentHasFaqs: boolean): Promise<Locale[]> {
  const response = await fetchContentType("faqs", {
    fields: ["locale"],
    pagination: { limit: 200 },
  });
  const rows: any[] = Array.isArray(response?.data) ? response.data : response?.data ? [response.data] : [];
  const present = new Set<Locale>();
  for (const row of rows) {
    const locale = publicLocaleFor(row?.locale ?? "");
    if (locale) present.add(locale);
  }
  if (currentHasFaqs) present.add(currentLocale);
  return i18n.locales.filter((locale) => present.has(locale));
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

  const [faqs, faqPage] = await Promise.all([
    fetchFaqs(params.locale),
    fetchFaqPage(params.locale),
  ]);
  const copy = getPublicUiCopy(params.locale).faq;
  const availableLocales = await availableFaqLocales(params.locale, faqs.length > 0);
  const alternates = routeAlternates(locale => `/${locale}/faq`, params.locale, availableLocales);

  const metadata = generateMetadataObject(faqPage?.seo, {
    locale: params.locale,
    alternates,
    fallbackTitle: copy.metaTitle,
    fallbackDescription: copy.metaDescription,
  });

  if (faqs.length === 0) {
    return { ...metadata, robots: { index: false, follow: true } };
  }
  return metadata;
}

export default async function FaqPage({ params }: { params: { locale: string } }) {
  if (!isValidLocale(params.locale)) notFound();

  const copy = getPublicUiCopy(params.locale);
  const [faqs, faqPage] = await Promise.all([
    fetchFaqs(params.locale),
    fetchFaqPage(params.locale),
  ]);
  const availableLocales = await availableFaqLocales(params.locale, faqs.length > 0);
  const heading = zoneText(faqPage, "heading") || copy.faq.heading;
  const subheading = zoneText(faqPage, "sub_heading") || copy.faq.subheading;

  return (
    <main className="bg-surface pb-16 pt-10 sm:pb-24 sm:pt-14">
      {faqs.length > 0 ? (
        <FaqPageSchema
          faqs={faqs}
          url={absoluteUrl(`/${params.locale}/faq`)}
          inLanguage={params.locale}
        />
      ) : null}
      <Container>
        <header className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">{copy.faq.eyebrow}</p>
          <h1 id="faq-heading" className="mt-3 text-3xl font-bold leading-tight text-primary sm:text-5xl">
            {heading}
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-7 text-neutral-600 sm:text-lg">
            {subheading}
          </p>
        </header>

        <section aria-labelledby="faq-heading" className="mx-auto mt-10 max-w-5xl sm:mt-14">
          {faqs.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {faqs.map((faq) => (
                <article
                  key={faq.id ?? faq.documentId ?? faq.question}
                  className="rounded-2xl border border-border bg-white p-5 shadow-sm sm:p-6"
                >
                  <h2 className="text-lg font-bold leading-snug text-primary">{faq.question}</h2>
                  <p className="mt-3 whitespace-pre-line text-sm leading-7 text-neutral-600">{faq.answer}</p>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-neutral-50 px-6 py-12 text-center">
              <h2 className="text-xl font-bold text-primary">{copy.faq.emptyTitle}</h2>
              <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-neutral-600">{copy.faq.emptyBody}</p>
              {params.locale !== "en" && availableLocales.includes("en") ? (
                <p className="mt-4">
                  <Link href="/en/faq" className="text-sm font-semibold text-brand underline underline-offset-4 hover:text-brand-hover">
                    {copy.faq.englishFaqLink}
                  </Link>
                </p>
              ) : null}
            </div>
          )}
        </section>

        <aside className="mx-auto mt-10 flex max-w-3xl flex-col items-center gap-3 rounded-2xl border border-border bg-neutral-50 px-6 py-6 text-center sm:flex-row sm:justify-between sm:text-left">
          <p className="text-sm leading-6 text-neutral-600">{copy.faq.subheading}</p>
          <Link
            href={`/${params.locale}/contact`}
            className="inline-flex shrink-0 items-center justify-center rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
          >
            {copy.faq.contactCta}
          </Link>
        </aside>
      </Container>
    </main>
  );
}
