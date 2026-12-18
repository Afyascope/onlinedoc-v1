"use client";

import { useState, useMemo } from "react";
import { IconSearch } from "@tabler/icons-react";
import { ProductCard } from "@/components/products/product-card";
import { getPublicUiCopy } from "@/lib/i18n/public-ui";

interface StrapiProduct {
  id: number;
  name: string;
  slug: string;
  description: string;
  price: number;
  featured?: boolean;
  images: any[];
  file?: { url?: string } | null;
  categories?: { name: string }[];
}

export function MarketplaceCatalog({ products, locale }: { products: StrapiProduct[]; locale: string }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("newest");

  const copy = getPublicUiCopy(locale).marketing;
  const purchasable = useMemo(() => products || [], [products]);

  const allCategories = useMemo(() => {
    const cats = new Set<string>();
    purchasable.forEach((p) => p.categories?.forEach((c) => cats.add(c.name)));
    return Array.from(cats).sort();
  }, [purchasable]);

  const filtered = useMemo(() => {
    let result = [...purchasable];

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description?.toLowerCase().includes(q)
      );
    }

    if (category) {
      result = result.filter((p) =>
        p.categories?.some((c) => c.name === category)
      );
    }

    switch (sort) {
      case "price_asc": result.sort((a, b) => a.price - b.price); break;
      case "price_desc": result.sort((a, b) => b.price - a.price); break;
      default: result.sort((a, b) => b.id - a.id); break;
    }

    return result;
  }, [purchasable, search, category, sort]);

  if (purchasable.length === 0) return null;

  return (
    <div id="marketplace" className="py-16 md:py-20">
      <h2 className="text-3xl md:text-5xl font-bold font-primary text-primary mb-4">
        {copy.digitalMarketplace}
      </h2>
      <p className="mb-8 max-w-2xl font-secondary text-lg text-neutral-500">
        {copy.marketplaceDescription}
      </p>

      <div className="flex flex-col sm:flex-row gap-3 mb-8">
        <div className="relative flex-1">
          <label htmlFor="marketplace-search" className="sr-only">
            {copy.searchProductsLabel}
          </label>
          <IconSearch size={18} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input
            id="marketplace-search"
            type="search"
            placeholder={copy.searchProductsPlaceholder}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-border bg-white py-2.5 pl-10 pr-4 text-sm text-primary placeholder:text-neutral-400 transition-all focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </div>
        <label htmlFor="marketplace-category" className="sr-only">
          {copy.allCategories}
        </label>
        <select
          id="marketplace-category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-border bg-white px-4 py-2.5 text-sm text-primary focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
        >
          <option value="">{copy.allCategories}</option>
          {allCategories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <label htmlFor="marketplace-sort" className="sr-only">
          {copy.sortNewest}
        </label>
        <select
          id="marketplace-sort"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="rounded-xl border border-border bg-white px-4 py-2.5 text-sm text-primary focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
        >
          <option value="newest">{copy.sortNewest}</option>
          <option value="price_asc">{copy.sortPriceLowHigh}</option>
          <option value="price_desc">{copy.sortPriceHighLow}</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <p className="py-12 text-center text-neutral-500">{copy.noProductsFound}</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filtered.map((product) => (
            <ProductCard key={product.id} product={product} locale={locale} />
          ))}
        </div>
      )}
    </div>
  );
}
