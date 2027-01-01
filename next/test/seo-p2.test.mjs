import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const source = async path => readFile(new URL(path, root), "utf8");

async function loadPureTypeScript(path) {
  const code = await source(path);
  const output = ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText;
  const module = { exports: {} };
  new Function("exports", "module", output)(module.exports, module);
  return module.exports;
}

test("metadata titles are descriptive, normalized and localized", async () => {
  const {
    resolveMetadataTitle,
    metadataFallback,
    isMeaningfulMetadataDescription,
  } = await loadPureTypeScript("lib/seo/metadata-quality.ts");

  assert.equal(
    resolveMetadataTitle("OnlineDoc Kenya | Online Health Services", "About OnlineDoc", "en"),
    "About OnlineDoc",
  );
  assert.equal(resolveMetadataTitle("hypertension", undefined, "en"), "Hypertension");
  assert.equal(resolveMetadataTitle("OnlineDoc", undefined, "sw"), "Huduma za afya mtandaoni");
  assert.equal(isMeaningfulMetadataDescription("Instructions"), false);
  assert.equal(isMeaningfulMetadataDescription("Learn how the test is performed."), true);
  assert.ok(metadataFallback("sw").description.includes("Pata taarifa za afya"));
});

test("product offers are emitted only for supported prices and currencies", async () => {
  const { buildProductOffer } = await loadPureTypeScript("lib/seo/product-offer.ts");
  const url = "https://www.onlinedoc.co.ke/en/products/meal-plan";
  const sellerId = "https://www.onlinedoc.co.ke/#organization";

  assert.deepEqual(buildProductOffer(url, 399, "KES", sellerId), {
    "@type": "Offer",
    url,
    price: "399",
    priceCurrency: "KES",
    seller: { "@id": sellerId },
  });
  assert.equal(buildProductOffer(url, 0, "KES", sellerId)?.price, "0");
  assert.equal(buildProductOffer(url, undefined, "KES", sellerId), undefined);
  assert.equal(buildProductOffer(url, -1, "KES", sellerId), undefined);
  assert.equal(buildProductOffer(url, "NaN", "KES", sellerId), undefined);
  assert.equal(buildProductOffer(url, 399, "KSH", sellerId), undefined);
});

test("page metadata and structured data use canonical, content-specific social imagery", async () => {
  const metadata = await source("lib/shared/metadata.ts");
  const article = await source("app/[locale]/(marketing)/blog/[slug]/page.tsx");
  const product = await source("app/[locale]/(marketing)/products/[slug]/page.tsx");
  const jsonLd = await source("components/seo/json-ld.tsx");

  assert.match(metadata, /openGraph:\s*\{/);
  assert.match(metadata, /twitter:\s*\{/);
  assert.match(metadata, /fallbackImage/);
  assert.match(metadata, /fallbackImageAlt/);
  assert.match(article, /fallbackImage: article\?\.image\?\.url/);
  assert.match(article, /fallbackImageAlt: article\?\.image\?\.alternativeText/);
  assert.match(article, /image: \{ fields: \["url", "alternativeText", "width", "height"\] \}/);
  assert.match(article, /seo: \{ populate: \["metaImage"\] \}/);
  assert.match(product, /fallbackImage: pageData\?\.images\?\.\[0\]\?\.url/);
  assert.match(product, /generateMetadataObject\(undefined/);
  assert.doesNotMatch(product, /seo: \{ populate: \["metaImage"\] \}/);
  assert.match(product, /images: \{ fields: \["url", "alternativeText", "width", "height"\] \}/);
  assert.doesNotMatch(product, /sku=\{product\.slug\}/);
  assert.match(product, /canonicalProductUrl/);
  assert.match(product, /name: product\.name, href: canonicalProductUrl/);
  assert.match(jsonLd, /\.\.\.\(imageUrl \? \{ image: \[imageUrl\] \} : \{\}\)/);
  assert.doesNotMatch(jsonLd, /og-default\.png/);
});

test("article links use published CMS relationships and respect the active locale", async () => {
  const article = await source("app/[locale]/(marketing)/blog/[slug]/page.tsx");
  const layout = await source("components/blog-layout.tsx");
  const healthCard = await source("components/health/health-card.tsx");
  const relationships = await source("../strapi/src/api/article/content-types/article/schema.json");

  for (const relation of ["conditions", "treatments", "medicalTests", "healthGuides", "nutritionGuides"]) {
    assert.match(relationships, new RegExp(`"${relation}"\\s*:\\s*\\{\\s*"type": "relation"`));
    assert.match(article, new RegExp(`items: article\\.${relation}`));
  }
  assert.match(article, /items=\{group\.items\?\.slice\(0, 3\)\}/);
  assert.match(article, /locale=\{params\.locale\}/);
  assert.match(article, /conditions: \{\s*fields:/);
  assert.match(article, /localizations: \{ fields: \["slug", "locale"\] \}/);
  assert.match(article, /categories: \{ fields: \["name"\] \}/);
  assert.match(layout, /\{relatedContent\}/);
  assert.match(healthCard, /contentDescription\(section, item\)/);
});

test("product canonical and breadcrumb URLs stay English-only without invented hreflang", async () => {
  const product = await source("app/[locale]/(marketing)/products/[slug]/page.tsx");

  assert.match(product, /canonical = absoluteUrl\(`\/en\/products\/\$\{params\.slug\}`\)/);
  assert.doesNotMatch(product, /detailAlternates/);
  assert.match(product, /name: product\.name, href: canonicalProductUrl/);
  assert.match(product, /url=\{canonicalProductUrl\}/);
});
