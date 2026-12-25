import { publicLocaleFor, type Locale } from "../../i18n.config";

export type SeoRevalidationDocument = {
  locale?: unknown;
  slug?: unknown;
};

const contentTypes = {
  "api::page.page": "pages",
  "api::article.article": "articles",
  "api::condition.condition": "conditions",
  "api::treatment.treatment": "treatments",
  "api::medical-test.medical-test": "medical-tests",
  "api::health-guide.health-guide": "health-guides",
  "api::nutrition-guide.nutrition-guide": "nutrition-guides",
  "api::product.product": "products",
  "api::faq.faq": "faqs",
  "api::global.global": "global",
  "api::blog-page.blog-page": "blog-page",
  "api::product-page.product-page": "product-page",
} as const;

type SeoContentType = keyof typeof contentTypes;

function isSeoContentType(uid: string): uid is SeoContentType {
  return Object.hasOwn(contentTypes, uid);
}

function localesFor(document: SeoRevalidationDocument): Locale[] {
  if (typeof document.locale !== "string") return ["en", "sw"];
  const locale = publicLocaleFor(document.locale);
  return locale ? [locale] : [];
}

function slugPath(slug: unknown): string | undefined {
  if (typeof slug !== "string" || !slug.trim() || slug.length > 200) return undefined;
  return encodeURIComponent(slug);
}

export function isSeoRevalidationContentType(uid: string): boolean {
  return isSeoContentType(uid);
}

export function seoRevalidationTag(uid: string): string | undefined {
  return isSeoContentType(uid) ? `strapi:${contentTypes[uid]}` : undefined;
}

export function seoRevalidationPaths(
  uid: string,
  documents: SeoRevalidationDocument[],
): string[] {
  if (!isSeoContentType(uid)) return [];

  const paths = new Set<string>();
  const locales = new Set(documents.flatMap(localesFor));
  if (locales.size === 0) {
    locales.add("en");
    locales.add("sw");
  }

  for (const locale of Array.from(locales)) {
    const prefix = `/${locale}`;
    const indexPaths: Partial<Record<SeoContentType, string>> = {
      "api::article.article": `${prefix}/blog`,
      "api::condition.condition": `${prefix}/health/conditions`,
      "api::treatment.treatment": `${prefix}/health/medicines`,
      "api::medical-test.medical-test": `${prefix}/health/tests`,
      "api::health-guide.health-guide": `${prefix}/health/guides`,
      "api::nutrition-guide.nutrition-guide": `${prefix}/health/nutrition`,
      "api::product.product": `${prefix}/products`,
      "api::faq.faq": `${prefix}/faq`,
      "api::global.global": prefix,
      "api::blog-page.blog-page": `${prefix}/blog`,
      "api::product-page.product-page": `${prefix}/products`,
    };
    const indexPath = indexPaths[uid];
    if (indexPath) paths.add(indexPath);
  }

  for (const document of documents) {
    for (const locale of localesFor(document)) {
      const prefix = `/${locale}`;
      const slug = slugPath(document.slug);
      if (uid === "api::page.page" && slug) {
        paths.add(slug === "homepage" ? prefix : `${prefix}/${slug}`);
      } else if (uid === "api::article.article" && slug) {
        paths.add(`${prefix}/blog/${slug}`);
        paths.add(`${prefix}/health/articles/${slug}`);
      } else if (uid === "api::condition.condition" && slug) {
        paths.add(`${prefix}/health/conditions/${slug}`);
      } else if (uid === "api::treatment.treatment" && slug) {
        paths.add(`${prefix}/health/medicines/${slug}`);
      } else if (uid === "api::medical-test.medical-test" && slug) {
        paths.add(`${prefix}/health/tests/${slug}`);
      } else if (uid === "api::health-guide.health-guide" && slug) {
        paths.add(`${prefix}/health/guides/${slug}`);
      } else if (uid === "api::nutrition-guide.nutrition-guide" && slug) {
        paths.add(`${prefix}/health/nutrition/${slug}`);
      } else if (uid === "api::product.product" && slug && locale === "en") {
        paths.add(`${prefix}/products/${slug}`);
      }
    }
  }

  return Array.from(paths);
}
