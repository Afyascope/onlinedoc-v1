import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/container";
import { Heading } from "@/components/elements/heading";
import { Subheading } from "@/components/elements/subheading";
import { HealthSearch } from "@/components/health/health-search";
import fetchContentType from "@/lib/strapi/fetchContentType";
import { healthSections, sectionTitle, healthLabel, type HealthListResponse, type HealthSection } from "@/lib/health/content";
import { routeAlternates, openGraphLocale } from "@/lib/seo/alternates";
import Link from "next/link";

function sectionFromParam(value: string): HealthSection | undefined {
  return (Object.keys(healthSections) as HealthSection[]).find(key => healthSections[key].route === value);
}

export async function generateMetadata({ params }: { params: { locale: string; section: string } }): Promise<Metadata> {
  const section = sectionFromParam(params.section);
  if (!section) return {};
  const title = sectionTitle(section, params.locale);
  const description = healthSections[section].intro[params.locale] || healthSections[section].intro.en;
  // The "articles" section mirrors the blog index; canonicalize it to /blog.
  const pathFor = section === "articles"
    ? (locale: string) => `/${locale}/blog`
    : (locale: string) => `/${locale}/health/${healthSections[section].route}`;
  const alternates = routeAlternates(pathFor, params.locale);
  return {
    title,
    description,
    alternates,
    openGraph: {
      title,
      description,
      url: alternates.canonical,
      locale: openGraphLocale(params.locale),
      siteName: "OnlineDoc Healthcare",
      type: "website",
      images: [{ url: "/og-default.png", width: 1200, height: 630, alt: "OnlineDoc Healthcare" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/og-default.png"],
    },
  };
}

export default async function HealthListing({ params }: { params: { locale: string; section: string } }) {
  const section = sectionFromParam(params.section);
  if (!section) notFound();
  const result = await fetchContentType(healthSections[section].api, { filters: { locale: params.locale }, sort: ["publishedAt:desc"] }) as HealthListResponse | null;
  const items = result?.data?.filter(item => item.slug && (item.title || item.name)) || [];
  return <main className="py-12 md:py-16"><Container>
    <header className="mb-9 max-w-3xl">
      <p className="mb-2 text-sm font-semibold text-brand"><Link className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand" href={`/${params.locale}/health`}>{healthLabel(params.locale, "library")}</Link></p>
      <Heading as="h1">{sectionTitle(section, params.locale)}</Heading>
      <Subheading className="mt-3">{healthSections[section].intro[params.locale] || healthSections[section].intro.en}</Subheading>
    </header>
    <HealthSearch items={items} section={section} locale={params.locale} />
  </Container></main>;
}
