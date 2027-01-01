import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const source = async (path) => readFile(new URL(path, root), "utf8");

test("sitemap includes contact and only lists locales with published FAQs", async () => {
  const sitemap = await source("app/sitemap.ts");

  assert.match(sitemap, /addRoute\(locale => `\/\$\{locale\}\/contact`/);
  assert.match(sitemap, /function fetchFaqLocales/);
  assert.match(sitemap, /fields: \["locale"\]/);
  assert.match(sitemap, /if \(faqLocales\.length > 0\)/);
  assert.match(sitemap, /addEntry\(\s*`\$\{baseUrl\}\/\$\{locale\}\/faq`,/);
  assert.match(sitemap, /faqAlternates\.languages/);
});

test("sitemap retains noindex filtering without requesting unsupported Product SEO", async () => {
  const sitemap = await source("app/sitemap.ts");

  const productQuery = sitemap.match(/const productQuery = \{([\s\S]*?)\n  \};/)?.[1];
  assert.ok(productQuery, "product sitemap query should be defined");
  assert.doesNotMatch(productQuery, /populate:/);
  assert.match(sitemap, /if \(isNoindex\(product\)\) continue/);
});

test("CMS robots directives are converted into Next.js metadata", async () => {
  const metadata = await source("lib/shared/metadata.ts");
  const product = await source("app/[locale]/(marketing)/products/[slug]/page.tsx");

  assert.match(metadata, /export function parseMetaRobots/);
  assert.match(metadata, /case 'noindex':\s*robots\.index = false/);
  assert.match(metadata, /case 'nofollow':\s*robots\.follow = false/);
  assert.match(metadata, /const robots = parseMetaRobots\(seo\?\.metaRobots\)/);
  assert.match(metadata, /\.\.\.\(robots \? \{ robots \} : \{\}\)/);
  assert.match(product, /generateMetadataObject\(undefined/);
  assert.doesNotMatch(product, /seo:\s*\{\s*populate:\s*\["metaImage"\]\s*\}/);
});

test("FAQ structured data matches the visible FAQ questions and answers", async () => {
  const jsonLd = await source("components/seo/json-ld.tsx");
  const faqPage = await source("app/[locale]/(marketing)/faq/page.tsx");

  assert.match(jsonLd, /export function FaqPageSchema/);
  assert.match(jsonLd, /"@type": "FAQPage"/);
  assert.match(jsonLd, /"@type": "Question"/);
  assert.match(jsonLd, /"@type": "Answer"/);
  assert.match(jsonLd, /\.filter\(faq => faq\.question && faq\.answer\)/);
  assert.match(faqPage, /faqs\.length > 0 \? \(\s*<FaqPageSchema/);
  assert.match(faqPage, /url=\{absoluteUrl\(`\/\$\{params\.locale\}\/faq`\)\}/);
});

test("locale switcher localizes its labels and handles English-only legal pages", async () => {
  const switcher = await source("components/locale-switcher.tsx");
  const ui = await source("lib/i18n/public-ui.ts");

  assert.match(switcher, /getPublicUiCopy\(currentLocale\)\.common/);
  assert.match(switcher, /aria-label=\{copy\.languageLabel\}/);
  assert.match(switcher, /copy\.languageUnavailable/);
  assert.match(switcher, /ENGLISH_ONLY_STATIC_ROUTES = new Set\(\["privacy-policy", "terms-of-service"\]\)/);
  assert.match(switcher, /if \(targetLocale !== "en" \|\| !staticRoute\) return null/);
  assert.match(switcher, /const activeLocale = isEnglishOnly \? "en" : currentLocale/);
  assert.match(ui, /languageLabel: "Language"/);
  assert.match(ui, /languageLabel: "Lugha"/);
});

test("not-found page uses localized copy and a locale-preserving home link", async () => {
  const notFound = await source("app/[locale]/not-found.tsx");
  const content = await source("components/not-found-content.tsx");

  assert.match(notFound, /<NotFoundContent \/>/);
  assert.match(content, /getLocaleFromPathname\(pathname\)/);
  assert.match(content, /getPublicUiCopy\(locale\)\.common/);
  assert.match(content, /localizedPath\(locale, "\/"\)/);
  assert.match(content, /copy\.notFoundTitle/);
  assert.match(content, /copy\.notFoundBody/);
  assert.match(content, /copy\.backToHome/);
});
