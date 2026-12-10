import type { Metadata, MetadataRoute } from 'next';

export const SITE_NAME = 'TripSplit';
export const SITE_TITLE = 'TripSplit: group trip planner and expense splitter';
export const SITE_DESCRIPTION =
  'Free group trip planner and expense splitter. Plan the route together, split costs by who was actually there and settle up in the fewest payments, with UPI.';
export const SITE_LOCALE = 'en_IN';
export const SITE_LANGUAGE = 'en-IN';
export const LOCAL_SITE_URL = 'http://localhost:3000';

const URL_SCHEME = /^[a-z][a-z0-9+.-]*:\/{2}/i;

export interface SiteUrlSources {
  configured?: string;
  vercelProduction?: string;
}

export function siteOrigin(value: string | undefined): string | null {
  const raw = (value ?? '').trim();
  if (raw === '') return null;
  const candidate = URL_SCHEME.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(candidate);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : null;
  } catch {
    return null;
  }
}

export function resolveSiteUrl(sources: SiteUrlSources): string {
  return siteOrigin(sources.configured) ?? siteOrigin(sources.vercelProduction) ?? LOCAL_SITE_URL;
}

export const SITE_URL = resolveSiteUrl({
  configured: process.env.NEXT_PUBLIC_SITE_URL,
  vercelProduction: process.env.VERCEL_PROJECT_PRODUCTION_URL,
});

export function siteVerification(google: string | undefined, bing: string | undefined): Metadata['verification'] {
  const googleToken = (google ?? '').trim();
  const bingToken = (bing ?? '').trim();
  if (googleToken === '' && bingToken === '') return undefined;
  return {
    ...(googleToken === '' ? {} : { google: googleToken }),
    ...(bingToken === '' ? {} : { other: { 'msvalidate.01': bingToken } }),
  };
}

export interface SocialCard {
  title: string;
  description: string;
  path?: string;
}

export function socialMetadata(card: SocialCard): Pick<Metadata, 'openGraph' | 'twitter'> {
  return {
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      locale: SITE_LOCALE,
      title: card.title,
      description: card.description,
      ...(card.path === undefined ? {} : { url: card.path }),
    },
    twitter: { card: 'summary', title: card.title, description: card.description },
  };
}

export interface PageSeo {
  path: string;
  title?: string;
  description?: string;
}

export function fullTitle(title: string | undefined): string {
  return title === undefined ? SITE_TITLE : `${title} | ${SITE_NAME}`;
}

export function pageMetadata(page: PageSeo): Metadata {
  const description = page.description ?? SITE_DESCRIPTION;
  return {
    ...(page.title === undefined ? {} : { title: page.title }),
    description,
    alternates: { canonical: page.path },
    ...socialMetadata({ title: fullTitle(page.title), description, path: page.path }),
  };
}

export interface PublishedPage {
  path: string;
  updated: string;
}

export const PUBLISHED_PAGES: readonly PublishedPage[] = [{ path: '/', updated: '2026-12-10' }];

export function absoluteUrl(siteUrl: string, path: string): string {
  return path === '/' ? siteUrl : `${siteUrl}${path}`;
}

export function sitemapEntries(siteUrl: string, pages: readonly PublishedPage[] = PUBLISHED_PAGES): MetadataRoute.Sitemap {
  return pages.map((page) => ({ url: absoluteUrl(siteUrl, page.path), lastModified: page.updated }));
}

export function robotsFile(siteUrl: string): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/' }],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
