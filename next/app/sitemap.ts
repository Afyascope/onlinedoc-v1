import { MetadataRoute } from "next";
import fetchContentType from "@/lib/strapi/fetchContentType";
import { i18n } from "@/i18n.config";
import { siteUrl } from "@/lib/config";
import { healthSections, type HealthSection } from "@/lib/health/content";
import { detailAlternates, localizedLocales, routeAlternates } from "@/lib/seo/alternates";

// CMS-backed URLs change after deployment. Regenerate hourly so new articles,
// products, and health entries reach the sitemap without a rebuild.
export const revalidate = 3600;

type SitemapEntry = MetadataRoute.Sitemap[number];

function toDate(value: unknown): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value as string);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function isNoindex(item: Record<string, any>): boolean {
  return /(?:^|[,\s])noindex(?:$|[,\s])/i.test(item?.seo?.metaRobots ?? "");
}

function isPlaceholder(item: Record<string, any>): boolean {
  const text = `${item?.slug ?? ""} ${item?.name ?? item?.title ?? ""}`;
  return /(?:^|[\s_-])(?:test|placeholder)(?:$|[\s_-])/i.test(text);
}

async function fetchLocaleCollection(
  contentType: string,
  locale: string,
  collectionLabel: string,
): Promise<Array<Record<string, any>>> {
  try {
    const response = await fetchContentType(contentType, {
      status: "published",
      filters: { locale },
      fields: "slug,updatedAt",
      // Explicit populate disables the global deepPopulate middleware so the
      // sitemap only pulls the localized slugs it needs for alternates.
      populate: {
        localizations: { fields: ["slug", "locale"] },
        seo: { fields: ["metaRobots"] },
      },
    });
    const list = response?.data;
    return Array.isArray(list) ? list : list ? [list] : [];
  } catch (error) {
    console.warn(
      `sitemap: failed to fetch ${collectionLabel} for locale "${locale}":`,
      error instanceof Error ? error.message : "unknown error",
    );
    return [];
  }
}

async function fetchFaqLocales() {
  const checks = await Promise.all(
    i18n.locales.map(async locale => {
      try {
        const response = await fetchContentType("faqs", {
          status: "published",
          filters: { locale },
          fields: ["locale"],
          pagination: { limit: 1 },
        });
        const list = response?.data;
        const rows = Array.isArray(list) ? list : list ? [list] : [];
        return rows.length > 0 ? locale : null;
      } catch (error) {
        console.warn(
          `sitemap: failed to check FAQs for locale "${locale}":`,
          error instanceof Error ? error.message : "unknown error",
        );
        return null;
      }
    }),
  );
  return checks.filter((locale): locale is (typeof i18n.locales)[number] => locale !== null);
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteUrl();
  const entries = new Map<string, SitemapEntry>();

  const addEntry = (
    url: string,
    languages: Record<string, string>,
    priority: number,
    changeFrequency: SitemapEntry["changeFrequency"],
    lastModified?: Date,
  ) => {
    if (entries.has(url)) return;
    const entry: SitemapEntry = { url, changeFrequency, priority };
    // Only emit lastmod when a real content date exists. A fresh `new Date()`
    // on every request falsely signals that static pages changed constantly.
    if (lastModified) entry.lastModified = lastModified;
    if (Object.keys(languages).length > 0) entry.alternates = { languages };
    entries.set(url, entry);
  };

  const addRoute = (
    pathFor: (locale: (typeof i18n.locales)[number]) => string,
    priority: number,
    changeFrequency: SitemapEntry["changeFrequency"],
  ) => {
    for (const locale of i18n.locales) {
      const { languages } = routeAlternates(pathFor, locale);
      addEntry(`${baseUrl}${pathFor(locale)}`, languages!, priority, changeFrequency);
    }
  };

  // Static, always-present routes that exist in both locales.
  addRoute(locale => `/${locale}/blog`, 0.8, "weekly");
  addRoute(locale => `/${locale}/products`, 0.8, "weekly");
  addRoute(locale => `/${locale}/health`, 0.8, "weekly");
  addRoute(locale => `/${locale}/contact`, 0.5, "yearly");
  // FAQ pages are noindexed for locales without published FAQs, so only list
  // locales that actually have CMS-backed answers.
  const faqLocales = await fetchFaqLocales();
  if (faqLocales.length > 0) {
    const faqAlternates = routeAlternates(
      locale => `/${locale}/faq`,
      i18n.defaultLocale,
      faqLocales,
    );
    for (const locale of faqLocales) {
      addEntry(
        `${baseUrl}/${locale}/faq`,
        faqAlternates.languages,
        0.5,
        "monthly",
      );
    }
  }
  // Legal pages are English-only and canonicalized to /en, so they are listed
  // once with no hreflang alternates.
  addEntry(`${baseUrl}/en/privacy-policy`, {}, 0.4, "yearly");
  addEntry(`${baseUrl}/en/terms-of-service`, {}, 0.4, "yearly");
  // The "articles" section is the same corpus as /blog (canonicalized there),
  // so it is excluded from the sitemap to avoid duplicate/competing URLs.
  const sitemapHealthSections = (
    Object.entries(healthSections) as Array<[HealthSection, (typeof healthSections)[HealthSection]]>
  ).filter(([section]) => section !== "articles");
  for (const [, definition] of sitemapHealthSections) {
    addRoute(locale => `/${locale}/health/${definition.route}`, 0.7, "weekly");
  }

  // Localized CMS pages, with reciprocal alternates derived from real
  // localization records (published-only via the status filter).
  const addDetailEntries = (
    items: Array<Record<string, any>>,
    locale: string,
    buildPath: (locale: string, slug: string) => string,
    priority: number,
  ) => {
    for (const item of items) {
      const slug = item?.slug;
      if (!slug || isNoindex(item) || isPlaceholder(item)) continue;
      const { languages } = detailAlternates(item?.localizations, {
        locale,
        slug,
        buildPath,
      });
      for (const [key, url] of Object.entries(languages!)) {
        if (key === "x-default") continue;
        addEntry(url, languages!, priority, "monthly", toDate(item?.updatedAt));
      }
    }
  };

  for (const locale of i18n.locales) {
    const pages = await fetchLocaleCollection("pages", locale, "pages");
    const homepage = pages.find(page => page?.slug === "homepage");
    const homepageLocales = localizedLocales(homepage?.localizations, locale);
    const homepageAlternates = routeAlternates(
      targetLocale => `/${targetLocale}`,
      locale,
      homepageLocales,
    );
    addEntry(
      `${baseUrl}/${locale}`,
      homepageAlternates.languages,
      1.0,
      "weekly",
      toDate(homepage?.updatedAt),
    );
    // "homepage" is served at /{locale} (the catch-all redirects it), so it is
    // not a distinct URL and must not appear in the sitemap.
    addDetailEntries(pages.filter(page => page?.slug && page.slug !== "homepage"), locale, (l, slug) => `/${l}/${slug}`, 0.7);

    const articles = await fetchLocaleCollection("articles", locale, "articles");
    addDetailEntries(articles, locale, (l, slug) => `/${l}/blog/${slug}`, 0.6);

    for (const [section, definition] of sitemapHealthSections) {
      const items = await fetchLocaleCollection(definition.api, locale, `health/${section}`);
      addDetailEntries(items, locale, (l, slug) => `/${l}/health/${definition.route}/${slug}`, 0.6);
    }
  }

  // Products are not localized: list published canonical entries under `en` only.
  const productPageSize = 100;
  const productQuery = {
    status: "published",
    fields: ["slug", "name", "updatedAt"],
    populate: { seo: { fields: ["metaRobots"] } },
    pagination: { page: 1, pageSize: productPageSize },
  };
  const firstProductPage = await fetchContentType(
    "products",
    productQuery,
    false,
    false,
    { throwOnError: true },
  );
  const productList: Array<Record<string, any>> = Array.isArray(firstProductPage?.data)
    ? [...firstProductPage.data]
    : firstProductPage?.data
      ? [firstProductPage.data]
      : [];
  const pageCount = Number(firstProductPage?.meta?.pagination?.pageCount) || 1;

  for (let page = 2; page <= pageCount; page += 1) {
    const productPage = await fetchContentType(
      "products",
      {
        ...productQuery,
        pagination: { page, pageSize: productPageSize },
      },
      false,
      false,
      { throwOnError: true },
    );
    if (Array.isArray(productPage?.data)) productList.push(...productPage.data);
    else if (productPage?.data) productList.push(productPage.data);
  }

  for (const product of productList) {
    const slug = product?.slug;
    if (!slug || isPlaceholder(product)) continue;
    if (isNoindex(product)) continue;
    addEntry(
      `${baseUrl}/${i18n.defaultLocale}/products/${slug}`,
      {},
      0.6,
      "monthly",
      toDate(product?.updatedAt),
    );
  }

  return Array.from(entries.values());
}
