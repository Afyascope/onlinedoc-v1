import { draftMode } from "next/headers";
import qs from "qs";
import { apiUrl } from "@/lib/config";
import { sanitizeStrapiMediaUrls } from "@/lib/strapi/sanitizeMedia";
import { isPublicLocale, strapiLocaleFor } from "@/i18n.config";

/**
 * Fetches data for a specified Strapi content type.
 *
 * @param {string} contentType - The type of content to fetch from Strapi.
 * @param {string} params - Query parameters to append to the API request.
 * @param {boolean} spreadData - If true, unwraps the response to return the first item (useful for single pages).
 * @return {Promise<any>} The fetched data.
 */

interface StrapiData {
  id: number;
  attributes: Record<string, any>; // Adjusted for standard Strapi v4/v5 structure
  [key: string]: any;
}

interface StrapiResponse {
  data: StrapiData | StrapiData[];
  meta?: any;
}

function normalizeLocaleQuery(params: Record<string, unknown>) {
  const filters =
    params.filters && typeof params.filters === "object"
      ? { ...(params.filters as Record<string, unknown>) }
      : null;

  if (filters && typeof filters.locale === "string" && isPublicLocale(filters.locale)) {
    filters.locale = strapiLocaleFor(filters.locale);
  }

  return filters ? { ...params, filters } : params;
}

export function spreadStrapiData(data: StrapiResponse): StrapiData | null {
  if (Array.isArray(data.data) && data.data.length > 0) {
    return data.data[0];
  }
  if (!Array.isArray(data.data)) {
    return data.data;
  }
  return null;
}

export default async function fetchContentType(
  contentType: string,
  params: Record<string, unknown> = {},
  spreadData?: boolean,
  fresh?: boolean,
  options: { throwOnError?: boolean } = {},
): Promise<any> {
  // 1. Check if we are in "Draft Mode" (Next.js Preview)
  const { isEnabled } = await draftMode();

  try {
    const queryParams = normalizeLocaleQuery(params);

    // 2. CRITICAL FIX: Use the correct Strapi param for previews
    if (isEnabled && queryParams.status === undefined) {
      queryParams.status = "draft";
    }

    // Construct the URL
    const url = new URL(`api/${contentType}`, `${apiUrl()}/`);

    // 3. CRITICAL FIX: Add Authorization Header
    // You cannot view drafts without a token.
    const headers: HeadersInit = {
      "Content-Type": "application/json",
    };

    if (process.env.STRAPI_API_TOKEN) {
      headers["Authorization"] = `Bearer ${process.env.STRAPI_API_TOKEN}`;
    }

    // Perform the fetch
    const response = await fetch(`${url.href}?${qs.stringify(queryParams)}`, {
      method: "GET",
      headers: headers,
      ...(isEnabled || fresh
        ? { cache: "no-store" }
        : { next: { revalidate: 60, tags: [`strapi:${contentType}`] } }),
    });

    if (!response.ok) {
      // Log the actual status text for easier debugging
      throw new Error(
        `Failed to fetch data from Strapi (url=${url.toString()}, status=${response.status} ${response.statusText})`
      );
    }

    const jsonData: StrapiResponse = sanitizeStrapiMediaUrls(await response.json(), apiUrl());
    return spreadData ? spreadStrapiData(jsonData) : jsonData;

  } catch (error) {
    console.error("FetchContentTypeError:", error);
    if (options.throwOnError) throw error;
    return null;
  }
}
