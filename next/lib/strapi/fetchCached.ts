import { cache } from "react";
import fetchContentType from "./fetchContentType";

export const fetchCached = cache(
  async (
    contentType: string,
    params?: Record<string, unknown>,
    spreadData?: boolean,
    fresh?: boolean,
    options?: { throwOnError?: boolean },
  ): Promise<any> => {
    return fetchContentType(contentType, params, spreadData, fresh, options);
  }
);
