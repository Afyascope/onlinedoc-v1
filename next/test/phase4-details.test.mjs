import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const source = async (path) => readFile(new URL(path, root), "utf8");

test("blog listing and detail pages localize navigation, dates and editorial labels", async () => {
  const layout = await source("components/blog-layout.tsx");
  const card = await source("components/blog/article-card.tsx");
  const format = await source("lib/i18n/format.ts");

  assert.match(layout, /getPublicUiCopy\(locale\)\.marketing/);
  assert.match(layout, /copy\.backToArticles/);
  assert.match(layout, /copy\.publishedBy/);
  assert.match(layout, /copy\.medicalDisclaimer/);
  assert.match(layout, /formatLongDate/);
  assert.doesNotMatch(layout, /Back to Articles|date-fns|format\(new Date/);
  assert.doesNotMatch(card, /date-fns|format\(new Date/);
  assert.match(card, /formatLongDate/);
  assert.match(card, /formatShortDate/);
  assert.match(format, /Intl\.DateTimeFormat/);
  assert.match(format, /sw-KE/);
});

test("product detail uses localized copy, accessible gallery controls and no legacy ambient layers", async () => {
  const product = await source("components/products/single-product.tsx");
  const page = await source("app/[locale]/(marketing)/products/[slug]/page.tsx");
  const buyButton = await source("components/marketplace/BuyButton.tsx");

  assert.match(product, /getPublicUiCopy\(locale\)\.marketing/);
  assert.match(product, /aria-roledescription="carousel"/);
  assert.match(product, /aria-label=\{copy\.productGallery\}/);
  assert.match(product, /aria-current=\{activeIndex === index/);
  assert.match(product, /copy\.whatsIncluded/);
  assert.match(product, /copy\.noPreview/);
  assert.doesNotMatch(product, /No preview available|No image available|What&apos;s included|Previous image|Next image|Digital Product|Currently unavailable/);
  assert.match(product, /type="button"/);
  assert.match(page, /<SingleProduct product=\{clientProduct\} locale=\{params\.locale\} \/>/);
  assert.doesNotMatch(page, /AmbientColor/);
  assert.match(buyButton, /getPublicUiCopy/);
  assert.match(buyButton, /copy\.buyNow/);
  assert.match(buyButton, /copy\.getForFree/);
  assert.match(buyButton, /copy\.paymentError/);
  assert.doesNotMatch(buyButton, /Buy Now|Get for Free|Processing\.\.\.|Unavailable/);
  assert.match(buyButton, /type="button"/);
});

test("health detail and listings use shared localized labels and date formatting", async () => {
  const detail = await source("app/[locale]/(marketing)/health/[section]/[slug]/page.tsx");
  const listing = await source("app/[locale]/(marketing)/health/[section]/page.tsx");
  const content = await source("lib/health/content.ts");

  assert.match(detail, /healthLabel\(params\.locale, "publishedBy"\)/);
  assert.match(detail, /healthLabel\(params\.locale, "lastUpdated"\)/);
  assert.match(detail, /healthLabel\(params\.locale, "readFullDisclaimer"\)/);
  assert.match(detail, /healthLabel\(params\.locale, "testResultNote"\)/);
  assert.match(detail, /formatLongDate/);
  assert.doesNotMatch(detail, /Published by|Last updated|Nyumbani|Read the full medical disclaimer/);
  assert.match(listing, /<Link/);
  assert.doesNotMatch(listing, /<a className="rounded-sm/);
  assert.match(content, /publishedBy: "Published by"/);
  assert.match(content, /publishedBy: "Imechapishwa na"/);
});

test("legal pages and empty library states localize shared chrome", async () => {
  const legal = await source("components/legal/legal-page.tsx");
  const emptyLibrary = await source("components/marketplace/EmptyLibrary.tsx");
  const ui = await source("lib/i18n/public-ui.ts");

  assert.match(legal, /getPublicUiCopy\(locale\)\.legal/);
  assert.match(legal, /copy\.eyebrow/);
  assert.match(legal, /copy\.effectiveDate/);
  assert.match(legal, /legal\.contactPage/);
  assert.match(legal, /copy\.contactBefore/);
  assert.doesNotMatch(legal, /Use our /);
  assert.doesNotMatch(legal, /OnlineDoc Legal|Effective date:|Last updated:|>Contact page</);
  assert.match(emptyLibrary, /getPublicUiCopy\(activeLocale\)\.marketing/);
  assert.match(emptyLibrary, /copy\.libraryEmpty/);
  assert.match(emptyLibrary, /copy\.browseProducts/);
  assert.doesNotMatch(emptyLibrary, /Your library is empty|Browse Products/);
  assert.match(ui, /errorTitle: "Something went wrong"/);
  assert.match(ui, /errorTitle: "Hitilafu imetokea"/);
});

test("marketing route group provides localized loading and error boundaries", async () => {
  const loading = await source("app/[locale]/(marketing)/loading.tsx");
  const error = await source("app/[locale]/(marketing)/error.tsx");

  assert.match(loading, /getLocaleFromPathname/);
  assert.match(loading, /role="status"/);
  assert.match(loading, /copy\.loading/);
  assert.match(error, /getLocaleFromPathname/);
  assert.match(error, /copy\.errorTitle/);
  assert.match(error, /copy\.tryAgain/);
  assert.match(error, /onClick=\{reset\}/);
  assert.match(error, /type="button"/);
  assert.match(error, /role="alert"/);
});
