import { describe, expect, it } from 'vitest';
import config from '../next.config';
import {
  LOCAL_SITE_URL,
  PUBLISHED_PAGES,
  SITE_DESCRIPTION,
  SITE_TITLE,
  absoluteUrl,
  fullTitle,
  pageMetadata,
  resolveSiteUrl,
  robotsFile,
  siteOrigin,
  siteVerification,
  sitemapEntries,
} from '@/lib/site';

const PRIVATE_PREFIXES = ['/t', '/j', '/new', '/profile', '/notifications', '/forgot'];

describe('site url', () => {
  it('prefers the configured url and keeps only its origin', () => {
    expect(resolveSiteUrl({ configured: 'https://trips.example.com/', vercelProduction: 'other.vercel.app' })).toBe(
      'https://trips.example.com',
    );
    expect(resolveSiteUrl({ configured: ' https://trips.example.com/some/path?x=1 ' })).toBe('https://trips.example.com');
  });

  it('adds https to a bare host', () => {
    expect(siteOrigin('trips.example.com')).toBe('https://trips.example.com');
  });

  it('falls back to the Vercel production domain, then to localhost', () => {
    expect(resolveSiteUrl({ configured: '', vercelProduction: 'tripsplit-app.vercel.app' })).toBe('https://tripsplit-app.vercel.app');
    expect(resolveSiteUrl({})).toBe(LOCAL_SITE_URL);
  });

  it('ignores values that are not web addresses', () => {
    expect(siteOrigin('ftp://files.example.com')).toBeNull();
    expect(siteOrigin('https://')).toBeNull();
    expect(siteOrigin('   ')).toBeNull();
    expect(resolveSiteUrl({ configured: 'ftp://files.example.com', vercelProduction: 'tripsplit-app.vercel.app' })).toBe(
      'https://tripsplit-app.vercel.app',
    );
  });
});

describe('site copy', () => {
  it('keeps the default title and description within search result lengths', () => {
    expect(SITE_TITLE.length).toBeLessThanOrEqual(60);
    expect(SITE_DESCRIPTION.length).toBeGreaterThanOrEqual(120);
    expect(SITE_DESCRIPTION.length).toBeLessThanOrEqual(160);
  });
});

describe('verification tags', () => {
  it('adds nothing when no token is set', () => {
    expect(siteVerification(undefined, undefined)).toBeUndefined();
    expect(siteVerification(' ', '')).toBeUndefined();
  });

  it('adds the Google and Bing tags that are set', () => {
    expect(siteVerification('g-token', undefined)).toEqual({ google: 'g-token' });
    expect(siteVerification(undefined, 'b-token')).toEqual({ other: { 'msvalidate.01': 'b-token' } });
    expect(siteVerification(' g-token ', 'b-token')).toEqual({ google: 'g-token', other: { 'msvalidate.01': 'b-token' } });
  });
});

describe('page metadata', () => {
  it('gives the home page a canonical and the default title', () => {
    const meta = pageMetadata({ path: '/' });
    expect(meta.title).toBeUndefined();
    expect(meta.description).toBe(SITE_DESCRIPTION);
    expect(meta.alternates).toEqual({ canonical: '/' });
    expect(meta.openGraph).toMatchObject({ url: '/', title: SITE_TITLE, siteName: 'TripSplit', locale: 'en_IN', type: 'website' });
    expect(meta.twitter).toMatchObject({ card: 'summary', title: SITE_TITLE });
  });

  it('uses the page title in the tab and the full title in share cards', () => {
    const meta = pageMetadata({ path: '/login', title: 'Sign in', description: 'Sign in to see your trips.' });
    expect(meta.title).toBe('Sign in');
    expect(fullTitle('Sign in')).toBe('Sign in | TripSplit');
    expect(meta.alternates).toEqual({ canonical: '/login' });
    expect(meta.openGraph).toMatchObject({ url: '/login', title: 'Sign in | TripSplit', description: 'Sign in to see your trips.' });
    expect(meta.twitter).toMatchObject({ title: 'Sign in | TripSplit', description: 'Sign in to see your trips.' });
  });
});

describe('sitemap', () => {
  it('lists published pages as absolute urls with their content date', () => {
    expect(
      sitemapEntries('https://trips.example.com', [
        { path: '/', updated: '2026-12-10' },
        { path: '/about', updated: '2027-01-02' },
      ]),
    ).toEqual([
      { url: 'https://trips.example.com', lastModified: '2026-12-10' },
      { url: 'https://trips.example.com/about', lastModified: '2027-01-02' },
    ]);
    expect(absoluteUrl('https://trips.example.com', '/demo')).toBe('https://trips.example.com/demo');
  });

  it('only publishes unique public pages with real dates', () => {
    const paths = PUBLISHED_PAGES.map((page) => page.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const page of PUBLISHED_PAGES) {
      expect(page.path.startsWith('/')).toBe(true);
      expect(Number.isNaN(Date.parse(page.updated))).toBe(false);
      expect(PRIVATE_PREFIXES.some((prefix) => page.path === prefix || page.path.startsWith(`${prefix}/`))).toBe(false);
    }
  });
});

describe('robots', () => {
  it('allows crawling and points to the sitemap', () => {
    expect(robotsFile('https://trips.example.com')).toEqual({
      rules: [{ userAgent: '*', allow: '/' }],
      sitemap: 'https://trips.example.com/sitemap.xml',
    });
  });
});

describe('noindex headers', () => {
  it('keeps every private app route out of search results', async () => {
    const rules = (await config.headers?.()) ?? [];
    const noindexed = rules
      .filter((rule) => rule.headers.some((header) => header.key === 'X-Robots-Tag' && header.value === 'noindex, nofollow'))
      .map((rule) => rule.source);
    expect(noindexed).toEqual(['/t/:path*', '/j/:path*', '/new', '/profile', '/notifications', '/forgot']);
  });

  it('leaves the site wide rule free of noindex', async () => {
    const rules = (await config.headers?.()) ?? [];
    const siteWide = rules.find((rule) => rule.source === '/(.*)');
    expect(siteWide?.headers.some((header) => header.key === 'X-Robots-Tag')).toBe(false);
  });
});
