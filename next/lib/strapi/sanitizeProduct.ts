/**
 * Server-side sanitization for Strapi product data before it is serialized to
 * the browser.
 *
 * The downloadable file URL (`file.url`) is server-only. The secure download
 * route (`/api/download/[orderItemId]`) is the only access mechanism and it
 * re-resolves the file authoritatively from Strapi. The browser only needs to
 * know whether a file exists and its type label (`mime` / `ext`).
 *
 * Product images are kept (their URLs are required to render the marketplace),
 * but private Cloudflare R2 image URLs are rewritten to the internal
 * `/api/media` proxy so the browser never receives a raw R2 object URL.
 *
 * `dynamic_zone` is also dropped from client-bound products: it is rendered
 * server-side via `DynamicZoneManager`, and dropping it avoids serializing the
 * (potentially recursive) product relations that carry `file.url`.
 */

export function toClientProduct(product: any): any {
  if (!product) return product;

  const { dynamic_zone, images, file, ...rest } = product;
  const safeFile = file ? { mime: file.mime ?? null, ext: file.ext ?? null } : null;
  return {
    ...sanitizeValue(rest),
    images: Array.isArray(images) ? images.map(clientMedia) : images,
    file: safeFile,
  };
}

export function toClientProducts(products: any[]): any[] {
  return (products ?? []).map(toClientProduct);
}

/**
 * Strips server-only file metadata from every product relation that can reach
 * the browser through a dynamic zone. This includes direct `related-products`
 * blocks, products nested under plans or other relations, and any unexpected
 * `file` object included by an automatic CMS population middleware.
 */
export function sanitizeProductDynamicZone(dynamicZone: any): any[] {
  return Array.isArray(dynamicZone) ? dynamicZone.map(sanitizeValue) : [];
}

function sanitizeValue(value: any): any {
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (!isPlainObject(value)) return value;

  if (isProductLike(value)) return toClientProduct(value);

  const sanitized: Record<string, any> = {};
  for (const [key, child] of Object.entries(value as Record<string, any>)) {
    if (key === "file" && isPlainObject(child)) {
      sanitized[key] = { mime: child.mime ?? null, ext: child.ext ?? null };
    } else if (key === "images" && Array.isArray(child)) {
      sanitized[key] = child.map(clientMedia);
    } else if (isProductLike(child)) {
      sanitized[key] = toClientProduct(child);
    } else {
      sanitized[key] = sanitizeValue(child);
    }
  }
  return sanitized;
}

function isPlainObject(value: any): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isProductLike(value: any): value is Record<string, any> {
  return isPlainObject(value)
    && !("__component" in value)
    && "slug" in value
    && ("file" in value || "images" in value)
    && ("name" in value || "title" in value || "price" in value);
}
function clientMedia(media: any): any {
  if (!media || typeof media !== "object") return media;
  const url = media.url;
  if (typeof url === "string" && isR2ObjectUrl(url)) {
    const filename = url.split("?")[0].split("/").filter(Boolean).pop();
    const prefix = (process.env.R2_PRODUCT_PREFIX || "products/").replace(/^\/+|\/+$/g, "");
    if (filename && prefix) {
      return { ...media, url: `/api/media/${prefix}/${encodeURIComponent(filename)}` };
    }
  }
  return media;
}

/**
 * True when a Strapi media URL points at a Cloudflare R2 object (raw or
 * signed). These are private bucket URLs and must be served through the
 * internal `/api/media` proxy rather than exposed to the browser directly.
 */
function isR2ObjectUrl(url: string): boolean {
  try {
    return new URL(url).hostname.endsWith(".r2.cloudflarestorage.com");
  } catch {
    return false;
  }
}
