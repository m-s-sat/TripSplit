import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const root = fileURLToPath(new URL('..', import.meta.url));

const isProduction = process.env.NODE_ENV === 'production';
const DEFAULT_API_URL = 'http://localhost:4000';
const DEV_HOT_RELOAD_SOURCE = 'ws://localhost:*';
const HSTS_MAX_AGE_SECONDS = 63_072_000;

const GTM_ORIGIN = 'https://www.googletagmanager.com';
const GTM_WILDCARD = 'https://*.googletagmanager.com';
const GA_WILDCARD = 'https://*.google-analytics.com';
const GA_ANALYTICS_WILDCARD = 'https://*.analytics.google.com';
const GOOGLE_AVATARS = 'https://lh3.googleusercontent.com';
const GSI_SCRIPT = 'https://accounts.google.com/gsi/client';
const GSI_STYLE = 'https://accounts.google.com/gsi/style';
const GSI_PATH = 'https://accounts.google.com/gsi/';

const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL ?? DEFAULT_API_URL).origin;
const apiSocketOrigin = apiOrigin.replace(/^http/, 'ws');

const connectSources = [
  "'self'",
  apiOrigin,
  apiSocketOrigin,
  GA_WILDCARD,
  GA_ANALYTICS_WILDCARD,
  GTM_WILDCARD,
  GSI_PATH,
  ...(isProduction ? [] : [DEV_HOT_RELOAD_SOURCE]),
];
const scriptSources = ["'self'", "'unsafe-inline'", GTM_ORIGIN, GSI_SCRIPT, ...(isProduction ? [] : ["'unsafe-eval'"])];
const styleSources = ["'self'", "'unsafe-inline'", GSI_STYLE];
const imageSources = ["'self'", 'data:', 'blob:', GTM_ORIGIN, GA_WILDCARD, GTM_WILDCARD, GOOGLE_AVATARS];
const frameSources = [GSI_PATH, GTM_ORIGIN];

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src ${scriptSources.join(' ')}`,
  `style-src ${styleSources.join(' ')}`,
  `img-src ${imageSources.join(' ')}`,
  "font-src 'self' data:",
  `connect-src ${connectSources.join(' ')}`,
  `frame-src ${frameSources.join(' ')}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const NOINDEX = 'noindex, nofollow';
const NOINDEX_SOURCES = ['/t/:path*', '/j/:path*', '/new', '/profile', '/notifications', '/forgot'];

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), payment=(), geolocation=()' },
  ...(isProduction ? [{ key: 'Strict-Transport-Security', value: `max-age=${HSTS_MAX_AGE_SECONDS}; includeSubDomains` }] : []),
];

const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@tripsplit/shared'],
  outputFileTracingRoot: root,
  turbopack: { root },
  poweredByHeader: false,
  async headers() {
    return [
      { source: '/(.*)', headers: securityHeaders },
      ...NOINDEX_SOURCES.map((source) => ({ source, headers: [{ key: 'X-Robots-Tag', value: NOINDEX }] })),
    ];
  },
  async rewrites() {
    return [{ source: '/favicon.ico', destination: '/icon.svg' }];
  },
};

export default config;
