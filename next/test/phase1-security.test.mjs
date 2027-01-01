import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";
import { loadTsModule } from "./helpers/load-ts.mjs";

const root = new URL("../", import.meta.url);
const source = async (path) => readFile(new URL(path, root), "utf8").catch(() => "");

test("dynamic-zone sanitization recursively strips product file URLs and rewrites R2 images", () => {
  const { sanitizeProductDynamicZone } = loadTsModule(
    new URL("../lib/strapi/sanitizeProduct.ts", import.meta.url),
  );

  const raw = [
    {
      __component: "dynamic-zone.related-products",
      products: [
        {
          id: 1,
          slug: "guide",
          name: "Guide",
          price: 500,
          file: { url: "/uploads/private-guide.pdf", mime: "application/pdf", ext: ".pdf" },
          images: [
            {
              url: "https://bucket.example.r2.cloudflarestorage.com/products/cover.webp?X-Amz-Signature=secret",
              mime: "image/webp",
            },
          ],
        },
      ],
    },
    {
      __component: "dynamic-zone.content",
      content: "Plain content",
      related: {
        product: {
          slug: "nested",
          name: "Nested",
          price: 0,
          file: { url: "/uploads/nested.pdf", mime: "application/pdf", ext: ".pdf" },
        },
      },
    },
  ];

  const sanitized = sanitizeProductDynamicZone(raw);
  const serialized = JSON.stringify(sanitized);

  assert.doesNotMatch(serialized, /private-guide\.pdf|nested\.pdf|X-Amz-Signature/);
  assert.equal(sanitized[0].products[0].file.url, undefined);
  assert.deepEqual(sanitized[0].products[0].file, { mime: "application/pdf", ext: ".pdf" });
  assert.match(sanitized[0].products[0].images[0].url, /^\/api\/media\//);
  assert.equal(sanitized[1].related.product.file.url, undefined);
  // Input is not mutated.
  assert.match(raw[0].products[0].file.url, /private-guide\.pdf/);
});

test("page and dynamic-zone boundaries sanitize CMS dynamic zones before rendering", async () => {
  const pageContent = await source("lib/shared/PageContent.tsx");
  const manager = await source("components/dynamic-zone/manager.tsx");

  assert.match(pageContent, /sanitizeProductDynamicZone/);
  assert.match(manager, /sanitizeProductDynamicZone/);
});

test("contact input validation rejects invalid payloads and normalizes valid input", () => {
  const { validateContactInput } = loadTsModule(
    new URL("../lib/contact/validation.ts", import.meta.url),
  );

  const invalid = validateContactInput({
    name: "",
    email: "not-an-email",
    message: "short",
  });
  assert.equal(invalid.ok, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.message);

  const valid = validateContactInput({
    name: "  Jane Doe  ",
    email: "  jane@example.com ",
    phone: " +254 700 000 000 ",
    message: "  I would like to ask about booking a consultation.  ",
  });
  assert.equal(valid.ok, true);
  assert.deepEqual(valid.value, {
    name: "Jane Doe",
    email: "jane@example.com",
    phone: "+254 700 000 000",
    message: "I would like to ask about booking a consultation.",
  });
});

test("contact endpoint is validated, rate-limited, and replaces the unvalidated preview endpoint", async () => {
  const route = await source("app/api/contact/route.ts");
  assert.match(route, /validateContactInput/);
  assert.match(route, /emailRateLimit/);
  assert.match(route, /status: 429/);
  assert.match(route, /status: 400/);

  await assert.rejects(
    () => stat(new URL("../app/api/preview/contact/route.ts", import.meta.url)),
    /ENOENT/,
  );
});

test("patient upload flow derives an allowlisted extension and verifies file signatures", async () => {
  const route = await source("app/api/upload/route.ts");
  const helper = await source("lib/patient-files/policy.mjs");

  assert.match(route, /createPatientUploadIntent/);
  assert.match(helper, /validatePatientFileIntent/);
  assert.match(helper, /signatures/);
  assert.match(helper, /validatePatientFile/);
  assert.doesNotMatch(route, /file\.name|public[\\/]uploads/);
});

test("FAQ and contact routes exist and are CMS-backed/accessible", async () => {
  const faqPage = await source("app/[locale]/(marketing)/faq/page.tsx");
  const contactPage = await source("app/[locale]/(marketing)/contact/page.tsx");
  const contactForm = await source("components/contact/contact-form.tsx");

  assert.match(faqPage, /fetchContentType\(|fetchCached\(/);
  assert.match(faqPage, /["']faqs["']/);
  assert.match(contactPage, /ContactForm/);
  assert.match(contactForm, /<label[^>]*htmlFor=/);
  assert.match(contactForm, /action|fetch\(\s*["']\/api\/contact["']/);
  assert.match(contactForm, /role="alert"|aria-live="assertive"/);
  assert.match(contactForm, /role="status"|aria-live="polite"/);
});

test("auth and marketplace client redirects preserve the active locale", async () => {
  const guard = await source("components/auth/AuthGuard.tsx");
  const login = await source("components/auth/LoginForm.tsx");
  const buy = await source("components/marketplace/BuyButton.tsx");
  const empty = await source("components/marketplace/EmptyLibrary.tsx");

  assert.match(guard, /stripLocalePrefix/);
  assert.match(guard, /localizedPath/);
  assert.match(login, /localizedPath/);
  assert.match(buy, /getLocaleFromPathname/);
  assert.match(buy, /localizedPath/);
  assert.match(empty, /locale/);
});

test("pure locale helpers extract and add supported public locale prefixes", async () => {
  const { getLocaleFromPathname, localizedPath } = await import("../lib/locale-path.mjs");

  assert.equal(getLocaleFromPathname("/sw/faq"), "sw");
  assert.equal(getLocaleFromPathname("/en/dashboard/patient"), "en");
  assert.equal(getLocaleFromPathname("/faq"), null);
  assert.equal(localizedPath("sw", "/faq"), "/sw/faq");
  assert.equal(localizedPath("en", "/login?redirect=%2Fsw%2Ffaq"), "/en/login?redirect=%2Fsw%2Ffaq");
  assert.equal(localizedPath(null, "/dashboard/patient"), "/en/dashboard/patient");
  assert.equal(localizedPath("en", "/sw/FAQ"), "/sw/FAQ");
});
