import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const root = fileURLToPath(new URL('..', import.meta.url));

const isProduction = process.env.NODE_ENV === 'production';
const DEFAULT_API_URL = 'http://localhost:4000';
const DEV_HOT_RELOAD_SOURCE = 'ws://localhost:*';
const HSTS_MAX_AGE_SECONDS = 63_072_000;

const apiOrigin = new URL(process.env.NEXT_PUBLIC_API_URL ?? DEFAULT_API_URL).origin;
const apiSocketOrigin = apiOrigin.replace(/^http/, 'ws');

const connectSources = ["'self'", apiOrigin, apiSocketOrigin, ...(isProduction ? [] : [DEV_HOT_RELOAD_SOURCE])];
const scriptSources = ["'self'", "'unsafe-inline'", ...(isProduction ? [] : ["'unsafe-eval'"])];

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src ${scriptSources.join(' ')}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src ${connectSources.join(' ')}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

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
    return [{ source: '/(.*)', headers: securityHeaders }];
  },
  async rewrites() {
    return [{ source: '/favicon.ico', destination: '/icon.svg' }];
  },
};

export default config;
