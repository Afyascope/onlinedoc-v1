import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { loadTsModule } from "./helpers/load-ts.mjs";

const root = new URL("../", import.meta.url);
const source = async (path) => readFile(new URL(path, root), "utf8");
const cache = new Map();
const { resolveMediaUrl } = loadTsModule(new URL("../lib/media/media-url.ts", import.meta.url), cache);
const { sanitizeStrapiMediaUrls } = loadTsModule(new URL("../lib/strapi/sanitizeMedia.ts", import.meta.url), cache);
const { strapiImage } = loadTsModule(new URL("../lib/strapi/strapiImage.ts", import.meta.url), cache);

test("media URL resolution is stable across server and client contexts", () => {
  assert.equal(
    resolveMediaUrl("/uploads/hero.jpg", { apiOrigin: "https://api.example" }),
    "https://api.example/uploads/hero.jpg",
  );
  assert.equal(
    resolveMediaUrl("https://bucket.r2.cloudflarestorage.com/products/cover.webp?X-Amz-Expires=900", {
      apiOrigin: "https://api.example",
      productPrefix: "products/",
    }),
    "/api/media/products/cover.webp",
  );
  assert.equal(resolveMediaUrl("/api/media/products/cover.webp"), "/api/media/products/cover.webp");
  assert.equal(resolveMediaUrl("//evil.example/image.jpg"), null);
  assert.equal(resolveMediaUrl("javascript:alert(1)"), null);
  assert.equal(resolveMediaUrl("/api/media/products/../private.pdf"), null);
  assert.equal(
    resolveMediaUrl("https://bucket.r2.cloudflarestorage.com/private/secret.pdf?X-Amz-Signature=secret", {
      productPrefix: "products/",
    }),
    null,
  );
  assert.equal(resolveMediaUrl("blob:http://localhost:3000/local-preview"), "blob:http://localhost:3000/local-preview");
  assert.equal(strapiImage("/uploads/hero.jpg"), "http://localhost:1337/uploads/hero.jpg");
});

test("Strapi responses are sanitized recursively before serialization", () => {
  const payload = sanitizeStrapiMediaUrls(
    {
      hero: {
        image: {
          mime: "image/jpeg",
          alt: "Hero",
          url: "https://bucket.r2.cloudflarestorage.com/products/hero.jpg?X-Amz-Signature=secret",
          formats: {
            small: {
              mime: "image/jpeg",
              url: "https://bucket.r2.cloudflarestorage.com/products/small_hero.jpg?X-Amz-Signature=secret",
            },
          },
        },
      },
      images: [
        { mime: "image/png", url: "/uploads/logo.png" },
      ],
      cta: { url: "/keep-this-relative-path" },
    },
    "https://api.example",
  );

  assert.equal(payload.hero.image.url, "/api/media/products/hero.jpg");
  assert.equal(payload.hero.image.formats.small.url, "/api/media/products/small_hero.jpg");
  assert.equal(payload.images[0].url, "https://api.example/uploads/logo.png");
  assert.equal(payload.cta.url, "https://api.example/keep-this-relative-path");
  assert.doesNotMatch(JSON.stringify(payload), /X-Amz|cloudflarestorage/);
});

test("fetch boundary sanitizes every Strapi response", async () => {
  const fetch = await source("lib/strapi/fetchContentType.ts");
  const sanitizer = await source("lib/strapi/sanitizeMedia.ts");
  const image = await source("lib/strapi/strapiImage.ts");

  assert.match(fetch, /sanitizeStrapiMediaUrls\(await response\.json\(\), apiUrl\(\)\)/);
  assert.match(sanitizer, /isStrapiMedia/);
  assert.match(sanitizer, /resolveMediaUrl\(record\.url/);
  assert.doesNotMatch(image, /noStore|document/);
});

test("shared MediaImage owns loading, loaded, and error states without delaying priority images", async () => {
  const component = await source("components/ui/media-image.tsx");
  const hero = await source("components/dynamic-zone/hero.tsx");
  const css = await source("app/globals.css");

  assert.match(component, /"use client"/);
  assert.match(component, /IconPhotoOff/);
  assert.match(component, /onError=/);
  assert.match(component, /onLoad=/);
  assert.match(component, /!priority && "z-10"/);
  assert.match(component, /state === "loaded" && "opacity-0"/);
  assert.match(component, /alt\.trim\(\) \?/);
  assert.doesNotMatch(component, /Background of a beautiful view|loading="lazy"|blur-sm|scale-105/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /#E9F0EF/);

  assert.doesNotMatch(hero, /decoding="sync"/);
  assert.match(hero, /<MediaImage[\s\S]*?priority/);
});

test("CMS image rendering is centralized in MediaImage", async () => {
  const files = [
    "components/blog/article-media.tsx",
    "components/products/product-media.tsx",
    "components/dynamic-zone/hero.tsx",
    "components/dynamic-zone/brands.tsx",
    "components/dynamic-zone/testimonials/index.tsx",
    "components/dynamic-zone/form-next-to-section.tsx",
    "components/logo.tsx",
    "components/products/modal.tsx",
    "components/products/single-product.tsx",
    "components/ui/animated-tooltip.tsx",
  ];
  for (const file of files) {
    const text = await source(file);
    assert.doesNotMatch(text, /from "next\/image"|<img|backgroundImage:\s*`url\(/, `${file} bypasses MediaImage`);
    assert.match(text, /MediaImage/, `${file} should use MediaImage`);
  }
});
