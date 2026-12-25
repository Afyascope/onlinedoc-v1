import type { Core } from "@strapi/strapi";

const publicContentTypes = new Set([
  "api::page.page",
  "api::article.article",
  "api::condition.condition",
  "api::treatment.treatment",
  "api::medical-test.medical-test",
  "api::health-guide.health-guide",
  "api::nutrition-guide.nutrition-guide",
  "api::product.product",
  "api::faq.faq",
  "api::global.global",
  "api::blog-page.blog-page",
  "api::product-page.product-page",
]);

const relevantActions = new Set([
  "create",
  "update",
  "publish",
  "unpublish",
  "delete",
  "deleteMany",
]);

type ContentRecord = {
  locale?: string;
  slug?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function contentRecord(value: unknown, fallbackLocale?: string): ContentRecord | undefined {
  if (!isRecord(value)) return undefined;
  return {
    ...(typeof value.slug === "string" ? { slug: value.slug } : {}),
    ...(typeof value.locale === "string"
      ? { locale: value.locale }
      : fallbackLocale
        ? { locale: fallbackLocale }
        : {}),
  };
}

function recordsFrom(value: unknown, fallbackLocale?: string): ContentRecord[] {
  if (Array.isArray(value)) {
    return value.flatMap(item => {
      const record = contentRecord(item, fallbackLocale);
      return record ? [record] : [];
    });
  }
  const record = contentRecord(value, fallbackLocale);
  return record ? [record] : [];
}

function configureRevalidation(strapi: Core.Strapi): {
  url: string;
  secret: string;
} {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) {
    const message = "REVALIDATE_SECRET is required to invalidate the Next.js SEO cache";
    if (process.env.NODE_ENV === "production") throw new Error(message);
    strapi.log.warn(`${message}; publishing will not invalidate public page and sitemap caches`);
  }

  const frontendUrl = process.env.CLIENT_URL || "http://localhost:3000";
  return {
    url: process.env.NEXT_REVALIDATE_URL || new URL("/api/revalidate", frontendUrl).toString(),
    secret: secret || "",
  };
}

export function registerSeoRevalidation(strapi: Core.Strapi): void {
  const { url, secret } = configureRevalidation(strapi);
  if (!secret) return;

  strapi.documents.use(async (context, next) => {
    if (!publicContentTypes.has(context.uid) || !relevantActions.has(context.action)) {
      return next();
    }

    const params = context.params as {
      data?: unknown;
      documentId?: unknown;
      locale?: unknown;
    };
    const locale = typeof params.locale === "string" ? params.locale : undefined;
    const documents = recordsFrom(params.data, locale);
    if (typeof params.documentId === "string" && context.action !== "create") {
      try {
        const previous = await strapi.documents(context.uid).findOne({
          documentId: params.documentId,
          ...(locale ? { locale } : {}),
          status: "published",
        });
        documents.push(...recordsFrom(previous, locale));
      } catch (error) {
        strapi.log.error(
          `Unable to read prior ${context.uid} document for cache invalidation`,
          error,
        );
      }
    }

    const result = await next();
    documents.push(...recordsFrom(result, locale));

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          authorization: `Bearer ${secret}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ uid: context.uid, documents }),
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) {
        strapi.log.error(
          `Next.js SEO cache invalidation failed (${response.status}) for ${context.uid}`,
        );
      }
    } catch (error) {
      strapi.log.error(`Next.js SEO cache invalidation request failed for ${context.uid}`, error);
    }

    return result;
  });
}
