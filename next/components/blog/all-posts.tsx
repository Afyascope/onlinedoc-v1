"use client";
import { useMemo, useState } from "react";
import FuzzySearch from "fuzzy-search";
import { IconSearch } from "@tabler/icons-react";
import { Article } from "@/types/types";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";
import { ArticleCard } from "./article-card";

export function AllPosts({
  articles,
  locale,
}: {
  articles: Article[];
  locale: string;
}) {
  const [search, setSearch] = useState("");
  const copy = getPublicUiCopy(locale).marketing;

  const searcher = useMemo(
    () => new FuzzySearch(articles, ["title"], { caseSensitive: false }),
    [articles],
  );
  const results = useMemo(
    () => (search.trim() ? searcher.search(search) : articles),
    [articles, search, searcher],
  );

  return (
    <section aria-label={copy.allPosts} className="w-full py-16 md:py-20">
      <div className="mb-10 flex flex-col items-stretch justify-between gap-6 border-b border-border pb-8 sm:flex-row sm:items-end">
        <div>
          <h2 className="font-primary text-3xl font-bold text-primary">{copy.allPosts}</h2>
          <p className="mt-2 font-secondary text-neutral-600">{copy.allPostsDescription}</p>
        </div>

        <div className="relative w-full sm:w-80">
          <label htmlFor="all-posts-search" className="sr-only">
            {copy.searchArticlesLabel}
          </label>
          <input
            id="all-posts-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={copy.searchArticlesPlaceholder}
            aria-label={copy.searchArticlesLabel}
            className="w-full rounded-xl border border-border bg-white py-3 pl-4 pr-10 text-sm text-primary placeholder:text-neutral-400 transition-all focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
          <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500">
            <IconSearch className="h-4 w-4" aria-hidden="true" />
          </div>
        </div>
      </div>

      {results.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-white px-6 py-16 text-center">
          <p className="font-secondary text-neutral-600">{copy.noArticlesFound}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 md:gap-8 lg:grid-cols-3">
          {results.map((article) => (
            <ArticleCard key={article.slug} article={article} locale={locale} />
          ))}
        </div>
      )}
    </section>
  );
}
