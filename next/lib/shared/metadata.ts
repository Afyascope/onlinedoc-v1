import { absoluteMediaUrl } from '../media/absolute-media-url';
import { siteUrl } from '../config';
import { isPublicLocale } from '@/i18n.config';
import { OPEN_GRAPH_LOCALE, type Alternates } from '../seo/alternates';
import {
  isMeaningfulMetadataDescription,
  metadataFallback,
  resolveMetadataTitle,
} from '../seo/metadata-quality';
import type { Metadata } from 'next';

const siteName = "OnlineDoc Healthcare";

function defaultSocialImageUrl(): string {
  try {
    return `${siteUrl()}/og-default.png`;
  } catch {
    return "/og-default.png";
  }
}

/** Shared fallback so every public page has a valid social preview image. */
function defaultOpenGraphImages() {
  return [
    {
      url: defaultSocialImageUrl(),
      width: 1200,
      height: 630,
      alt: `${siteName} — online consultations, health library, and digital health products`,
    },
  ];
}

type RobotsDirectives = {
  index?: boolean;
  follow?: boolean;
  noarchive?: boolean;
  nosnippet?: boolean;
  noimageindex?: boolean;
  nocache?: boolean;
};

/**
 * Convert the CMS robots string (for example "noindex, follow") into Next.js
 * metadata directives. Unknown tokens are ignored so a typo in the CMS cannot
 * unintentionally make a page indexable or non-indexable.
 */
export function parseMetaRobots(value: unknown): Metadata['robots'] | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;

  const robots: RobotsDirectives = {};
  for (const token of value.toLowerCase().split(/[,\s]+/).filter(Boolean)) {
    switch (token) {
      case 'all':
        robots.index = true;
        robots.follow = true;
        break;
      case 'none':
        robots.index = false;
        robots.follow = false;
        break;
      case 'index':
        robots.index = true;
        break;
      case 'noindex':
        robots.index = false;
        break;
      case 'follow':
        robots.follow = true;
        break;
      case 'nofollow':
        robots.follow = false;
        break;
      case 'noarchive':
        robots.noarchive = true;
        break;
      case 'nosnippet':
        robots.nosnippet = true;
        break;
      case 'noimageindex':
        robots.noimageindex = true;
        break;
      case 'nocache':
        robots.nocache = true;
        break;
    }
  }

  return Object.keys(robots).length > 0 ? robots : undefined;
}

export function generateMetadataObject(
  seo: any,
  options?: {
    locale?: string;
    type?: string;
    canonical?: string;
    alternates?: Alternates;
    publishedTime?: string;
    modifiedTime?: string;
    authors?: string[];
    fallbackTitle?: string;
    fallbackDescription?: string;
    fallbackImage?: string;
    fallbackImageAlt?: string;
  }
) {
  const locale = options?.locale || "en";
  const defaults = metadataFallback(locale);
  const type = options?.type || "website";
  const canonical = options?.canonical;
  const alternates = options?.alternates ?? (canonical ? { canonical } : undefined);
  const openGraphLocale = isPublicLocale(locale) ? OPEN_GRAPH_LOCALE[locale] : locale;
  const title = resolveMetadataTitle(seo?.metaTitle, options?.fallbackTitle, locale);
  const description = [
    seo?.metaDescription,
    seo?.ogDescription,
    options?.fallbackDescription,
  ].find(isMeaningfulMetadataDescription) || defaults.description;
  const robots = parseMetaRobots(seo?.metaRobots);

  const ogImageUrl = absoluteMediaUrl(seo?.metaImage?.url)
    || absoluteMediaUrl(options?.fallbackImage);
  const images = ogImageUrl
    ? [{
        url: ogImageUrl,
        width: seo?.metaImage?.width || 1200,
        height: seo?.metaImage?.height || 630,
        alt: seo?.metaImage?.alternativeText || options?.fallbackImageAlt || title,
      }]
    : defaultOpenGraphImages();

  const twitterSource = typeof seo?.twitterImage === "string"
    ? seo.twitterImage
    : seo?.twitterImage?.url;
  const twitterImageUrl = absoluteMediaUrl(twitterSource) || ogImageUrl;
  const twitterImages = twitterImageUrl
    ? [{ url: twitterImageUrl }]
    : [{ url: defaultSocialImageUrl() }];
  const socialTitle = (value: unknown) =>
    resolveMetadataTitle(value, options?.fallbackTitle, locale) || title;

  return {
    title,
    description,
    ...(robots ? { robots } : {}),
    openGraph: {
      title: socialTitle(seo?.ogTitle),
      description,
      locale: openGraphLocale,
      type,
      siteName,
      ...(alternates?.canonical ? { url: alternates.canonical } : {}),
      ...(type === "article" && options?.publishedTime
        ? { publishedTime: options.publishedTime }
        : {}),
      ...(type === "article" && options?.modifiedTime
        ? { modifiedTime: options.modifiedTime }
        : {}),
      ...(type === "article" && options?.authors?.length
        ? { authors: options.authors }
        : {}),
      images,
    },
    twitter: {
      card: seo?.twitterCard || 'summary_large_image',
      title: socialTitle(seo?.twitterTitle),
      description: isMeaningfulMetadataDescription(seo?.twitterDescription)
        ? seo.twitterDescription
        : description,
      images: twitterImages,
    },
    ...(alternates ? { alternates } : {}),
  }
}
