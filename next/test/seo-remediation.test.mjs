import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import test from "node:test";
import { loadTsModule } from "./helpers/load-ts.mjs";

const root = new URL("../", import.meta.url);
const source = async path => readFile(new URL(path, root), "utf8");
const revalidation = loadTsModule(new URL("../lib/seo/revalidation.ts", import.meta.url));

test("SEO revalidation paths use only the actual locale slug and canonical product URL", () => {
  const healthPaths = revalidation.seoRevalidationPaths(
    "api::condition.condition",
    [{ locale: "sw-KE", slug: "shinikizo-la-damu" }],
  );
  assert.deepEqual(healthPaths, [
    "/sw/health/conditions",
    "/sw/health/conditions/shinikizo-la-damu",
  ]);

  const productPaths = revalidation.seoRevalidationPaths(
    "api::product.product",
    [{ slug: "meal-plan" }],
  );
  assert.ok(productPaths.includes("/en/products/meal-plan"));
  assert.ok(productPaths.includes("/en/products"));
  assert.ok(productPaths.includes("/sw/products"));
  assert.equal(productPaths.filter(path => path.endsWith("/meal-plan")).length, 1);
  assert.deepEqual(revalidation.seoRevalidationPaths("api::private.user", []), []);
});

test("Strapi publish updates invoke the authenticated Next.js revalidation endpoint", async () => {
  const sourceText = await source("../strapi/src/seo-revalidation.ts");
  const { registerSeoRevalidation } = loadTsModule(
    new URL("../../strapi/src/seo-revalidation.ts", import.meta.url),
  );
  const previousSecret = process.env.REVALIDATE_SECRET;
  const previousUrl = process.env.NEXT_REVALIDATE_URL;
  const previousFetch = globalThis.fetch;
  process.env.REVALIDATE_SECRET = "local-test-secret";
  process.env.NEXT_REVALIDATE_URL = "http://localhost:3000/api/revalidate";

  let middleware;
  let request;
  const documents = uid => ({
    findOne: async () => ({ slug: "old-slug", locale: "sw-KE" }),
  });
  documents.use = value => { middleware = value; };

  try {
    globalThis.fetch = async (url, options) => {
      request = { url, options };
      return new Response(null, { status: 200 });
    };

    registerSeoRevalidation({
      documents,
      log: { warn() {}, error() {} },
    });

    const result = await middleware(
      {
        uid: "api::article.article",
        action: "update",
        params: {
          documentId: "document-1",
          locale: "sw-KE",
          data: { slug: "new-slug" },
        },
      },
      async () => ({ slug: "new-slug", locale: "sw-KE" }),
    );

    assert.deepEqual(result, { slug: "new-slug", locale: "sw-KE" });
    assert.equal(request.url, "http://localhost:3000/api/revalidate");
    assert.equal(request.options.headers.authorization, "Bearer local-test-secret");
    assert.deepEqual(JSON.parse(request.options.body), {
      uid: "api::article.article",
      documents: [
        { slug: "new-slug", locale: "sw-KE" },
        { slug: "old-slug", locale: "sw-KE" },
        { slug: "new-slug", locale: "sw-KE" },
      ],
    });
    for (const action of ["unpublish", "delete"]) {
      await middleware(
        {
          uid: "api::article.article",
          action,
          params: { documentId: "document-1", locale: "sw-KE" },
        },
        async () => undefined,
      );
      assert.deepEqual(JSON.parse(request.options.body), {
        uid: "api::article.article",
        documents: [{ slug: "old-slug", locale: "sw-KE" }],
      });
    }
    assert.match(sourceText, /status: "published"/);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousSecret === undefined) delete process.env.REVALIDATE_SECRET;
    else process.env.REVALIDATE_SECRET = previousSecret;
    if (previousUrl === undefined) delete process.env.NEXT_REVALIDATE_URL;
    else process.env.NEXT_REVALIDATE_URL = previousUrl;
  }
});

test("revalidation endpoint uses a bearer secret, explicit cache tags, routes, and sitemap", async () => {
  const endpoint = await source("app/api/revalidate/route.ts");
  assert.match(endpoint, /timingSafeEqual/);
  assert.match(endpoint, /authorization/);
  assert.doesNotMatch(endpoint, /searchParams\.get\(['"]secret/);
  assert.match(endpoint, /revalidateTag\(tag\)/);
  assert.match(endpoint, /revalidatePath\(["']\/sitemap\.xml["']\)/);
  assert.match(endpoint, /isSeoRevalidationContentType/);
});

test("detail routes distinguish CMS failures from missing records", async () => {
  const routes = [
    "app/[locale]/(marketing)/[slug]/page.tsx",
    "app/[locale]/(marketing)/blog/[slug]/page.tsx",
    "app/[locale]/(marketing)/health/[section]/[slug]/page.tsx",
    "app/[locale]/(marketing)/products/[slug]/page.tsx",
  ];

  for (const path of routes) {
    const route = await source(path);
    assert.match(route, /notFound\(\)/, `${path} must use Next.js notFound()`);
    assert.match(route, /throwOnError:\s*true/, `${path} must propagate CMS failures`);
  }

  const fetcher = await source("lib/strapi/fetchContentType.ts");
  assert.match(fetcher, /if \(options\.throwOnError\) throw error/);
  assert.match(fetcher, /queryParams\.status === undefined/);
});

test("uncertain CMS routes have no ancestor loading boundary that can flush a 200 shell", async () => {
  const loadingFiles = [
    "app/[locale]/(marketing)/loading.tsx",
    "app/[locale]/blog/loading.tsx",
    "app/[locale]/blog/[slug]/loading.tsx",
    "app/[locale]/products/loading.tsx",
    "app/[locale]/loading.tsx",
  ];
  for (const path of loadingFiles) {
    await assert.rejects(() => stat(new URL(path, root)), /ENOENT/);
  }
});

test("public static image assets bypass locale middleware and resolve the social fallback", async () => {
  const middleware = await source("middleware.ts");
  assert.ok(middleware.includes("og-default\\\\.png"));
  assert.match(middleware, /jpe\?g\|gif\|svg\|webp\|avif/);

  const layout = await source("app/layout.tsx");
  const metadata = await source("lib/shared/metadata.ts");
  const jsonLd = await source("components/seo/json-ld.tsx");
  for (const file of [layout, metadata]) {
    assert.match(file, /og-default\.png/);
  }
  assert.doesNotMatch(jsonLd, /og-default\.png/);
});

test("sitemap fetches published products, paginates, filters noindex, and emits one canonical locale", async () => {
  const sitemap = await source("app/sitemap.ts");
  assert.match(sitemap, /status: "published"/);
  assert.match(sitemap, /pagination: \{ page: 1, pageSize: productPageSize \}/);
  assert.match(sitemap, /for \(let page = 2; page <= pageCount; page \+= 1\)/);
  assert.match(sitemap, /if \(isNoindex\(product\)\) continue/);
  assert.match(
    sitemap,
    /`\$\{baseUrl\}\/\$\{i18n\.defaultLocale\}\/products\/\$\{slug\}`/,
  );
});

test("legacy hosts redirect permanently to the configured production origin", async () => {
  const config = await source("next.config.mjs");
  assert.match(config, /"onlinedoc\.co\.ke", "www\.afyascope\.co\.ke", "afyascope\.co\.ke"/);
  assert.match(config, /destination: "https:\/\/www\.onlinedoc\.co\.ke\/:path\*"/);
  assert.match(config, /permanent: true/);
});
