export type CookieSameSite = 'lax' | 'strict' | 'none';

export interface MailConfig {
  host: string | null;
  port: number;
  secure: boolean;
  user: string | null;
  pass: string | null;
  from: string;
}

export interface CookieConfig {
  secure: boolean;
  sameSite: CookieSameSite;
  domain: string | null;
}

export interface AppConfig {
  port: number;
  databaseUrl: string | null;
  pgliteDir: string | null;
  jwtSecret: string;
  corsOrigins: string[] | null;
  production: boolean;
  rateLimit: boolean;
  demoTtlHours: number;
  redisUrl: string | null;
  appUrl: string;
  googleClientId: string | null;
  mail: MailConfig;
  cookie: CookieConfig;
}

const DEV_SECRET = 'tripsplit-local-development-secret-change-me';
const DEFAULT_FROM = 'TripSplit <no-reply@tripsplit.local>';
const DEFAULT_APP_URL = 'http://localhost:3000';

function readNumber(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function readText(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

export const REDIS_URL_HINT =
  'REDIS_URL must look like redis://default:password@host:port. Copy the public endpoint (host and port) from your Redis provider.';

function readRedisUrl(value: string | undefined): string | null {
  const text = readText(value);
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    throw new Error(REDIS_URL_HINT);
  }
  if ((url.protocol !== 'redis:' && url.protocol !== 'rediss:') || url.hostname.length === 0) {
    throw new Error(REDIS_URL_HINT);
  }
  return text;
}

function readSameSite(value: string | undefined, production: boolean): CookieSameSite {
  const setting = value?.trim().toLowerCase();
  if (setting === 'lax' || setting === 'strict' || setting === 'none') return setting;
  return production ? 'none' : 'lax';
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const production = env.NODE_ENV === 'production';
  const jwtSecret = env.JWT_SECRET || (production ? '' : DEV_SECRET);
  if (jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 characters in production');
  }
  const pgliteSetting = env.PGLITE_DIR || '.data/pglite';
  const origins = (env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter((origin) => origin.length > 0);
  return {
    port: readNumber(env.PORT, 4000),
    databaseUrl: env.DATABASE_URL && env.DATABASE_URL.length > 0 ? env.DATABASE_URL : null,
    pgliteDir: pgliteSetting === 'memory' ? null : pgliteSetting,
    jwtSecret,
    corsOrigins: origins.length > 0 ? origins : null,
    production,
    rateLimit: env.RATE_LIMIT !== 'off',
    demoTtlHours: readNumber(env.DEMO_TTL_HOURS, 48),
    redisUrl: readRedisUrl(env.REDIS_URL),
    appUrl: (readText(env.APP_URL) ?? DEFAULT_APP_URL).replace(/\/+$/, ''),
    googleClientId: readText(env.GOOGLE_CLIENT_ID),
    mail: {
      host: readText(env.SMTP_HOST),
      port: readNumber(env.SMTP_PORT, 587),
      secure: env.SMTP_SECURE === 'true',
      user: readText(env.SMTP_USER),
      pass: readText(env.SMTP_PASS),
      from: readText(env.MAIL_FROM) ?? DEFAULT_FROM,
    },
    cookie: {
      secure: production,
      sameSite: readSameSite(env.COOKIE_SAMESITE, production),
      domain: readText(env.COOKIE_DOMAIN),
    },
  };
}

export function testConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    port: 0,
    databaseUrl: null,
    pgliteDir: null,
    jwtSecret: 'test-secret-that-is-long-enough-for-hs256',
    corsOrigins: null,
    production: false,
    rateLimit: false,
    demoTtlHours: 48,
    redisUrl: null,
    appUrl: DEFAULT_APP_URL,
    googleClientId: 'test-google-client-id',
    mail: { host: null, port: 587, secure: false, user: null, pass: null, from: DEFAULT_FROM },
    cookie: { secure: false, sameSite: 'lax', domain: null },
    ...overrides,
  };
}
