import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const source = async (path) => readFile(new URL(path, root), "utf8");

test("homepage and non-homepage hero share safe CMS media without fake clinician content", async () => {
  const hero = await source("components/dynamic-zone/hero.tsx");

  assert.match(hero, /if \(isHomepageHero\)/);
  assert.match(hero, /<MediaImage[\s\S]*?src=\{backgroundImage\.url\}/);
  assert.match(hero, /localizedPath\(locale, cta\.URL\)/);
  assert.doesNotMatch(hero, /Dr\.\s*Amara Okoye|sore throat|bg-\[#E0FCFF\]|Need medical advice\?/);
});

test("features render editorial CMS cards without legacy animated skeletons or dynamic Tailwind classes", async () => {
  const features = await source("components/dynamic-zone/features/index.tsx");

  assert.doesNotMatch(features, /"use client"|framer-motion|GradientContainer|FeatureIconContainer|IconRocket|Skeleton(?:One|Two|Three|Four)/);
  assert.doesNotMatch(features, /md:col-span-\$\{/);
  assert.match(features, /globe_card/);
  assert.match(features, /ray_card/);
  assert.match(features, /graph_card/);
  assert.match(features, /social_media_card/);
  assert.match(features, /<article/);
  assert.match(features, /<h3/);
  assert.match(features, /<dl/);
});

test("testimonials, launches and brands use server-rendered editorial sections with safe media", async () => {
  const testimonials = await source("components/dynamic-zone/testimonials/index.tsx");
  const launches = await source("components/dynamic-zone/launches.tsx");
  const brands = await source("components/dynamic-zone/brands.tsx");

  for (const [name, file] of [["testimonials", testimonials], ["launches", launches], ["brands", brands]]) {
    assert.doesNotMatch(file, /"use client"|framer-motion|AmbientColor/, `${name} should be a server-rendered editorial section`);
  }
  assert.doesNotMatch(testimonials, /TestimonialsMarquee|TestimonialsSlider|setInterval|ambient/);
  assert.match(testimonials, /<figure/);
  assert.match(testimonials, /<blockquote/);
  assert.match(testimonials, /<figcaption/);
  assert.match(testimonials, /<MediaImage[\s\S]*?src=\{user\.image\.url\}/);

  assert.doesNotMatch(launches, /StickyScroll|useScroll|useMotionValueEvent|IconRocket|backgrounds/);
  assert.match(launches, /<ol/);
  assert.match(launches, /mission_number/);

  assert.doesNotMatch(brands, /AnimatePresence|useMemo|useEffect|setTimeout|setLogos|activeLogoSet/);
  assert.doesNotMatch(brands, /strapiImage\(logo\.image\.url\)/);
  assert.match(brands, /<MediaImage[\s\S]*?src=\{logo\.image\?\.url\}/);
  assert.match(brands, /<ul/);
});

test("pricing routes consultation CTAs through the authenticated flow instead of WhatsApp placeholders", async () => {
  const pricing = await source("components/dynamic-zone/pricing.tsx");

  assert.doesNotMatch(pricing, /^"use client"|wa\.me|254700000000|window\.open|#FF4D4D|Book Consultation|Recommended/);
  assert.match(pricing, /CONSULTATION_PATH = "\/dashboard\/patient\/consultations\/new"/);
  assert.match(pricing, /localizedPath\(locale, rawCtaUrl\)/);
  assert.match(pricing, /getPublicUiCopy\(locale\)/);
  assert.match(pricing, /copy\.bookConsultation/);
  assert.match(pricing, /copy\.recommended/);
  assert.match(pricing, /as=\{Link\}/);
  assert.match(pricing, /additional_perks/);
});

test("CTA, FAQ and rich content use canonical semantic sections", async () => {
  const cta = await source("components/dynamic-zone/cta.tsx");
  const faq = await source("components/dynamic-zone/faq.tsx");
  const content = await source("components/dynamic-zone/content.tsx");

  assert.doesNotMatch(cta, /"use client"|framer-motion|AmbientColor/);
  assert.match(cta, /<section/);
  assert.match(cta, /localizedPath\(locale, cta\.URL as string\)/);
  assert.match(cta, /as=\{Link\}/);

  assert.doesNotMatch(faq, /"use client"|framer-motion|as="h1"|IconHelpHexagonFilled/);
  assert.match(faq, /<section/);
  assert.match(faq, /<details/);
  assert.match(faq, /<summary/);
  assert.match(faq, /<h2/);

  assert.match(content, /<section/);
  assert.match(content, /BlocksRenderer/);
  assert.match(content, /prose/);
});

test("CMS form sections reuse the contact form and keep social links safe", async () => {
  const formSection = await source("components/dynamic-zone/form-next-to-section.tsx");
  const contactForm = await source("components/contact/contact-form.tsx");

  assert.doesNotMatch(formSection, /StarBackground|ShootingStars|AnimatedTooltip|"use client"/);
  assert.match(formSection, /<ContactForm locale=\{locale\} \/>/);
  assert.match(formSection, /aria-label=\{social\.title\}/);
  assert.match(formSection, /noopener noreferrer/);
  assert.match(formSection, /isSafeHref/);
  assert.doesNotMatch(contactForm, /\{message\}\s*\{message\}/);
});

test("marketing UI labels are localized through public copy instead of hardcoded English", async () => {
  const ui = await source("lib/i18n/public-ui.ts");
  const allPosts = await source("components/blog/all-posts.tsx");
  const productsHero = await source("components/products/products-hero.tsx");
  const featured = await source("components/products/featured.tsx");
  const catalog = await source("app/[locale]/(marketing)/products/catalog.tsx");
  const blogPage = await source("app/[locale]/(marketing)/blog/page.tsx");
  const productsPage = await source("app/[locale]/(marketing)/products/page.tsx");

  assert.match(ui, /marketing: \{/);
  assert.match(ui, /allPosts: "All articles"/);
  assert.match(ui, /allPosts: "Makala zote"/);
  assert.match(ui, /bookConsultation: "Book consultation"/);
  assert.match(ui, /bookConsultation: "Weka miadi ya ushauri"/);
  assert.match(ui, /noProductsFound: "No products found"/);
  assert.match(ui, /noProductsFound: "Hakuna bidhaa zilizopatikana"/);

  assert.match(allPosts, /getPublicUiCopy\(locale\)\.marketing/);
  assert.doesNotMatch(allPosts, /All Posts|Search articles\.\.\.|No articles found matching/);
  assert.match(productsHero, /getPublicUiCopy\(locale\)\.marketing/);
  assert.doesNotMatch(productsHero, /Explore Products|Learn More|Featured product|Digital health products coming soon/);
  assert.match(featured, /getPublicUiCopy\(locale\)\.marketing/);
  assert.doesNotMatch(featured, /Featured Innovations|Featured products from the OnlineDoc ecosystem/);
  assert.match(catalog, /getPublicUiCopy\(locale\)\.marketing/);
  assert.doesNotMatch(catalog, /Digital Health Marketplace|Search products\.\.\.|All Categories|No products found|Price: Low to High/);
  assert.match(blogPage, /getPublicUiCopy\(params\.locale\)\.marketing/);
  assert.match(productsPage, /getPublicUiCopy\(params\.locale\)\.marketing/);
});

test("removed legacy dynamic-zone skeletons and marquee components are no longer present", async () => {
  const legacyPaths = [
    "components/dynamic-zone/features/skeletons/first.tsx",
    "components/dynamic-zone/features/skeletons/fourth.tsx",
    "components/dynamic-zone/testimonials/slider.tsx",
    "components/dynamic-zone/testimonials/testimonials-marquee.tsx",
    "components/gradient-container.tsx",
  ];

  for (const path of legacyPaths) {
    await assert.rejects(() => source(path), { code: "ENOENT" }, `${path} should be removed`);
  }
});
