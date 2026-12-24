import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { loadTsModule } from "./helpers/load-ts.mjs";

const root = new URL("../", import.meta.url);
const source = async (path) => readFile(new URL(path, root), "utf8");
const { resolveMediaUrl } = loadTsModule(new URL("../lib/media/media-url.ts", import.meta.url));

test("product image URLs are routed through the internal /api/media proxy", async () => {
  const sanitize = await source("lib/strapi/sanitizeProduct.ts");
  const mediaUrl = await source("lib/media/media-url.ts");

  assert.match(mediaUrl, /\.r2\.cloudflarestorage\.com/);
  assert.match(mediaUrl, /\/api\/media\//);
  assert.match(sanitize, /resolveMediaUrl\(media\.url/);

  assert.equal(
    resolveMediaUrl(
      "https://bucket.example.r2.cloudflarestorage.com/products/cover.webp?X-Amz-Expires=900",
      { apiOrigin: "https://api.example", productPrefix: "products/" },
    ),
    "/api/media/products/cover.webp",
  );
  assert.equal(
    resolveMediaUrl(
      "https://bucket.example.r2.cloudflarestorage.com/private/secret.webp?X-Amz-Signature=secret",
      { apiOrigin: "https://api.example", productPrefix: "products/" },
    ),
    null,
  );
  assert.equal(
    resolveMediaUrl("/api/media/products/cover.webp", { apiOrigin: "https://api.example" }),
    "/api/media/products/cover.webp",
  );
});
