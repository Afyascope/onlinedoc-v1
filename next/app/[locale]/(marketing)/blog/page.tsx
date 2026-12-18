import { type Metadata } from "next";

import { Container } from "@/components/container";
import { Heading } from "@/components/elements/heading";
import { Subheading } from "@/components/elements/subheading";
import { ArticleCard } from "@/components/blog/article-card";
import { AllPosts } from "@/components/blog/all-posts";
import fetchContentType from "@/lib/strapi/fetchContentType";
import { fetchCached } from "@/lib/strapi/fetchCached";
import { Article } from "@/types/types";
import { generateMetadataObject } from '@/lib/shared/metadata';
import { routeAlternates } from '@/lib/seo/alternates';
import { getPublicUiCopy } from '@/lib/i18n/public-ui';

import ClientSlugHandler from "../ClientSlugHandler";

export async function generateMetadata({
  params,
}: {
  params: { locale: string };
}): Promise<Metadata> {
  const pageData = await fetchContentType('blog-page', {
    filters: { locale: params.locale },
    populate: "seo.metaImage",
  }, true)

  const seo = pageData?.seo;
  const copy = getPublicUiCopy(params.locale).marketing;
  const metadata = generateMetadataObject(seo, {
    locale: params.locale,
    alternates: routeAlternates(locale => `/${locale}/blog`, params.locale),
    fallbackTitle: copy.allPosts,
    fallbackDescription: copy.allPostsDescription,
  });
  return metadata;
}

export default async function Blog({
  params,
}: {
  params: { locale: string, slug: string };
}) {
  const blogPage = await fetchCached('blog-page', {
    filters: { locale: params.locale },
  }, true)
  const articles = await fetchContentType('articles', {
    filters: { locale: params.locale },
  }, false, true)

  const articleList: Article[] = articles?.data ?? [];
  const [featured, ...rest] = articleList;

  const copy = getPublicUiCopy(params.locale).marketing;
  const localizedSlugs = blogPage?.localizations?.reduce(
    (acc: Record<string, string>, localization: any) => {
      acc[localization.locale] = "blog";
      return acc;
    },
    { [params.locale]: "blog" }
  ) ?? { [params.locale]: "blog" };

  return (
    <main className="relative overflow-hidden py-16 md:py-20">
      <ClientSlugHandler localizedSlugs={localizedSlugs} />
      <Container className="flex flex-col items-center justify-between pb-16">
        <header className="w-full max-w-3xl pt-4 text-left md:pt-12">
          <p className="font-secondary text-xs font-semibold uppercase tracking-[0.16em] text-brand sm:text-sm">
            OnlineDoc Healthcare
          </p>
          <h1 className="mt-4 font-primary text-4xl font-bold leading-tight tracking-tight text-primary md:text-5xl">
            {blogPage?.heading || copy.allPosts}
          </h1>
          <p className="mt-5 max-w-2xl font-secondary text-base leading-relaxed text-neutral-600 md:text-lg">
            {blogPage?.sub_heading || copy.allPostsDescription}
          </p>
        </header>

        {featured && (
          <section aria-label={copy.featuredArticle} className="relative z-20 mt-8 w-full md:mt-12">
            <p className="mb-4 font-secondary text-sm font-bold uppercase tracking-wide text-brand">
              {copy.featuredArticle}
            </p>
            <ArticleCard article={featured} locale={params.locale} variant="featured" />
          </section>
        )}

        {rest.length > 0 && <AllPosts articles={rest} locale={params.locale} />}
      </Container>
    </main>
  );
}
