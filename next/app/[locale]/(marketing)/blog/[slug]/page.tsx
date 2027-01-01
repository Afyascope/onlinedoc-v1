import React from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";

import { BlogLayout } from "@/components/blog-layout";
import fetchContentType from "@/lib/strapi/fetchContentType";
import { fetchCached } from "@/lib/strapi/fetchCached";
import { BlocksRenderer as BetterBlocksRenderer } from "@qkix/better-blocks-react-renderer";
import { generateMetadataObject } from '@/lib/shared/metadata';
import { isMeaningfulMetadataDescription } from "@/lib/seo/metadata-quality";
import { detailAlternates, absoluteUrl } from '@/lib/seo/alternates';
import { absoluteMediaUrl } from '@/lib/media/absolute-media-url';
import { ArticleSchema, BreadcrumbSchema } from "@/components/seo/json-ld";
import { RelatedContent } from "@/components/health/health-section";
import { healthLabel, type HealthItem, type HealthSection } from "@/lib/health/content";

import ClientSlugHandler from "../../ClientSlugHandler";

export async function generateMetadata({
  params,
}: {
  params: { slug: string; locale: string };
}): Promise<Metadata> {
  const article = await fetchContentType(
    "articles",
    {
      filters: { slug: params.slug, locale: params.locale },
      populate: {
        seo: { populate: ["metaImage"] },
        localizations: { fields: ["slug", "locale"] },
        image: { fields: ["url", "alternativeText", "width", "height"] },
      },
    },
    true,
    undefined,
    { throwOnError: true },
  );

  if (!article) {
    notFound();
  }

  const seo = article?.seo;
  return generateMetadataObject(seo, {
    locale: params.locale,
    type: "article",
    publishedTime: article?.publishedAt,
    modifiedTime: article?.updatedAt,
    authors: ["OnlineDoc Healthcare"],
    alternates: detailAlternates(article?.localizations, {
      locale: params.locale,
      slug: params.slug,
      buildPath: (locale, slug) => `/${locale}/blog/${slug}`,
    }),
    fallbackTitle: article?.title,
    fallbackDescription: isMeaningfulMetadataDescription(article?.description)
      ? article.description
      : article?.title
        ? params.locale === "sw"
          ? `Elimu ya afya kuhusu ${article.title} kutoka OnlineDoc Healthcare.`
          : `Health education on ${article.title} from OnlineDoc Healthcare.`
        : undefined,
    fallbackImage: article?.image?.url,
    fallbackImageAlt: article?.image?.alternativeText,
  });
}

export default async function SingleArticlePage({
  params,
}: {
  params: { slug: string; locale: string };
}) {
  const article = await fetchCached(
    "articles",
    {
      filters: {
        slug: params.slug,
        locale: params.locale,
      },
      populate: {
        seo: { populate: ["metaImage"] },
        localizations: { fields: ["slug", "locale"] },
        image: { fields: ["url", "alternativeText", "width", "height"] },
        categories: { fields: ["name"] },
        conditions: {
          fields: ["name", "slug", "locale", "shortDescription"],
          populate: { image: { fields: ["url", "alternativeText"] } },
        },
        treatments: {
          fields: ["name", "slug", "locale", "description"],
        },
        medicalTests: {
          fields: ["name", "slug", "locale", "shortDescription"],
        },
        healthGuides: {
          fields: ["title", "slug", "locale", "shortDescription"],
        },
        nutritionGuides: {
          fields: ["title", "slug", "locale", "shortDescription"],
          populate: { image: { fields: ["url", "alternativeText"] } },
        },
        dynamic_zone: {
          on: {
            "dynamic-zone.related-articles": {
              fields: ["heading", "sub_heading"],
              populate: {
                articles: {
                  fields: [
                    "title",
                    "slug",
                    "description",
                    "articleType",
                    "publishedAt",
                    "updatedAt",
                    "locale",
                  ],
                  populate: {
                    image: { fields: ["url", "alternativeText"] },
                    categories: { fields: ["name"] },
                  },
                },
                CTA: true,
              },
            },
            "dynamic-zone.cta": {
              fields: ["heading", "sub_heading"],
              populate: { CTAs: true },
            },
          },
        },
      },
    },
    true,
    true,
    { throwOnError: true },
  );

  if (!article) {
    notFound();
  }

  const localizedSlugs = article.localizations?.reduce(
    (acc: Record<string, string>, localization: any) => {
      acc[localization.locale] = localization.slug;
      return acc;
    },
    { [params.locale]: params.slug }
  );

  const seo = (article as { seo?: any }).seo;
  const articleUrl = absoluteUrl(`/${params.locale}/blog/${params.slug}`);
  const imageSource = seo?.metaImage?.url || article.image?.url;

  const breadcrumbs = [
    {
      name: params.locale === "sw" ? "Nyumbani" : "Home",
      href: absoluteUrl(`/${params.locale}`),
    },
    {
      name: params.locale === "sw" ? "Makala" : "Blog",
      href: absoluteUrl(`/${params.locale}/blog`),
    },
    { name: article.title, href: articleUrl },
  ];
  const relatedGroups: Array<{ section: HealthSection; key: string; items?: HealthItem[] }> = [
    { section: "conditions", key: "relatedConditions", items: article.conditions },
    { section: "medicines", key: "relatedTreatments", items: article.treatments },
    { section: "tests", key: "relatedTests", items: article.medicalTests },
    { section: "guides", key: "relatedGuides", items: article.healthGuides },
    { section: "nutrition", key: "relatedNutrition", items: article.nutritionGuides },
  ];
  const relatedContent = relatedGroups.map(group => (
    <RelatedContent
      key={group.section}
      title={healthLabel(params.locale, group.key)}
      items={group.items?.slice(0, 3)}
      section={group.section}
      locale={params.locale}
    />
  ));

  return (
    <>
      <ArticleSchema
        title={article.title}
        description={article.description || undefined}
        url={articleUrl}
        imageUrl={absoluteMediaUrl(imageSource)}
        datePublished={article.publishedAt}
        dateModified={article.updatedAt}
        inLanguage={params.locale}
      />
      <BreadcrumbSchema items={breadcrumbs} />
      <BlogLayout
        article={article}
        locale={params.locale}
        breadcrumbs={breadcrumbs}
        relatedContent={relatedContent}
      >
        <ClientSlugHandler localizedSlugs={localizedSlugs} />
        <BetterBlocksRenderer content={article.content as never} />
      </BlogLayout>
    </>
  );
}
