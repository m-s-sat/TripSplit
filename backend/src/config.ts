export interface AppConfig {
  port: number;
  databaseUrl: string | null;
  pgliteDir: string | null;
  jwtSecret: string;
  corsOrigins: string[] | null;
  production: boolean;
  rateLimit: boolean;
  demoTtlHours: number;
}

const DEV_SECRET = 'tripsplit-local-development-secret-change-me';

function readNumber(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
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
    ...overrides,
  };
}
