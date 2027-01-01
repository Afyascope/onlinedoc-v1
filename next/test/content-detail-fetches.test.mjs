import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const repoRoot = new URL("../../", import.meta.url);
const source = async (path) => readFile(new URL(path, root), "utf8");
const repoSource = async (path) => readFile(new URL(path, repoRoot), "utf8");
const json = async (path) => JSON.parse(await repoSource(path));

function objectBlock(source, marker) {
  const markerIndex = source.indexOf(marker);
  assert.notEqual(markerIndex, -1, `Missing ${marker}`);

  const openIndex = source.indexOf("{", markerIndex);
  let depth = 0;
  for (let index = openIndex; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    if (source[index] === "}") depth -= 1;
    if (depth === 0) return source.slice(openIndex, index + 1);
  }

  assert.fail(`Unclosed object after ${marker}`);
}

test("product detail metadata and fetches use only Product schema fields", async () => {
  const productSchema = await json(
    "strapi/src/api/product/content-types/product/schema.json",
  );
  const categorySchema = await json(
    "strapi/src/api/category/content-types/category/schema.json",
  );
  const productPage = await source(
    "app/[locale]/(marketing)/products/[slug]/page.tsx",
  );
  const metadata = productPage.slice(
    productPage.indexOf("export async function generateMetadata"),
    productPage.indexOf("export default async function SingleProductPage"),
  );
  const detailFetch = productPage.slice(
    productPage.indexOf('const product = await fetchCached("products"'),
    productPage.indexOf("\n\n  if (!product)"),
  );

  assert.equal(Object.hasOwn(productSchema.attributes, "seo"), false);
  assert.equal(Object.hasOwn(categorySchema.attributes, "slug"), false);
  assert.doesNotMatch(productPage, /productSeo|seo:\s*\{\s*populate/);
  assert.match(metadata, /fallbackTitle:\s*pageData\?\.name/);
  assert.match(metadata, /fallbackDescription:[\s\S]*?pageData\.description/);
  assert.match(metadata, /images:\s*\{\s*fields:/);
  for (const field of ["images", "file", "perks", "categories", "dynamic_zone"]) {
    assert.match(detailFetch, new RegExp(`${field}:\\s*\\{`));
    assert.ok(
      Object.hasOwn(productSchema.attributes, field),
      `${field} must be declared by the Product schema`,
    );
  }
  assert.doesNotMatch(
    objectBlock(detailFetch, "categories: {"),
    /fields:\s*\[[^\]]*["']slug["']/,
  );
  assert.match(productPage, /ProductSchema/);
});

test("article detail populates only relations supported by their Strapi schemas", async () => {
  const articleSchema = await json(
    "strapi/src/api/article/content-types/article/schema.json",
  );
  const categorySchema = await json(
    "strapi/src/api/category/content-types/category/schema.json",
  );
  const articlePage = await source(
    "app/[locale]/(marketing)/blog/[slug]/page.tsx",
  );
  const detailFetchStart = articlePage.indexOf('const article = await fetchCached(');
  const detailFetch = articlePage.slice(
    detailFetchStart,
    articlePage.indexOf("\n\n  if (!article)", detailFetchStart),
  );

  assert.ok(Object.hasOwn(articleSchema.attributes, "seo"));
  assert.ok(Object.hasOwn(articleSchema.attributes, "content"));
  assert.ok(Object.hasOwn(articleSchema.attributes, "image"));
  assert.ok(Object.hasOwn(articleSchema.attributes, "categories"));
  assert.ok(Object.hasOwn(categorySchema.attributes, "name"));
  assert.equal(Object.hasOwn(categorySchema.attributes, "slug"), false);

  for (const relation of ["treatments", "medicalTests", "healthGuides"]) {
    const targetApi = articleSchema.attributes[relation].target.split(".")[1];
    const targetSchema = await json(
      `strapi/src/api/${targetApi}/content-types/${targetApi}/schema.json`,
    );
    assert.equal(
      Object.hasOwn(targetSchema.attributes, "image"),
      false,
      `${targetApi} does not expose an image field`,
    );
    const relationQuery = objectBlock(detailFetch, `${relation}: {`);
    assert.doesNotMatch(relationQuery, /populate:\s*\{\s*image:/);
  }

  assert.match(detailFetch, /image:\s*\{\s*fields:/);
  const categoriesQuery = objectBlock(detailFetch, "categories: {");
  assert.match(categoriesQuery, /fields:\s*\["name"\]/);
  assert.doesNotMatch(categoriesQuery, /["']slug["']/);
  assert.match(detailFetch, /dynamic_zone:\s*\{\s*on:/);
  const dynamicZoneQuery = objectBlock(detailFetch, "dynamic_zone: {");
  const relatedArticlesQuery = objectBlock(
    dynamicZoneQuery,
    '"dynamic-zone.related-articles": {',
  );
  assert.match(relatedArticlesQuery, /fields:\s*\["heading",\s*"sub_heading"\]/);
  assert.match(relatedArticlesQuery, /categories:\s*\{\s*fields:\s*\["name"\]/);
  assert.doesNotMatch(relatedArticlesQuery, /categories:\s*\{[\s\S]*?["']slug["']/);
  assert.match(articlePage, /BetterBlocksRenderer content=\{article\.content as never\}/);
  assert.match(articlePage, /ArticleSchema/);
  assert.match(articlePage, /detailAlternates/);
});

test("article cards route to locale-specific full article pages", async () => {
  const listing = await source("app/[locale]/(marketing)/blog/page.tsx");
  const card = await source("components/blog/article-card.tsx");
  const detail = await source("app/[locale]/(marketing)/blog/[slug]/page.tsx");

  assert.match(listing, /<ArticleCard article=\{featured\} locale=\{params\.locale\}/);
  assert.match(card, /return `\/\$\{locale\}\/blog\/\$\{article\.slug\}`/);
  assert.match(detail, /filters:\s*\{\s*slug:\s*params\.slug,\s*locale:\s*params\.locale/s);
  assert.equal((detail.match(/notFound\(\)/g) || []).length, 2);
});
