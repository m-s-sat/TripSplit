import { describe, expect, it } from 'vitest';
import { REDIS_URL_HINT, loadConfig } from '../src/config';
import { explicitSslMode } from '../src/db/client';

const SECRET = 'a-redis-password-that-must-never-be-printed';

describe('REDIS_URL', () => {
  it('is optional', () => {
    expect(loadConfig({ REDIS_URL: '' }).redisUrl).toBeNull();
    expect(loadConfig({}).redisUrl).toBeNull();
  });

  it('accepts redis and rediss URLs with a host', () => {
    const plain = `redis://default:${SECRET}@redis-12345.example.com:12345`;
    expect(loadConfig({ REDIS_URL: plain }).redisUrl).toBe(plain);
    const tls = `rediss://default:${SECRET}@redis-12345.example.com:12345`;
    expect(loadConfig({ REDIS_URL: tls }).redisUrl).toBe(tls);
  });

  it('rejects a URL with no host without echoing the password', () => {
    for (const value of [`redis://default:${SECRET}@:`, `redis://default:${SECRET}@`, `https://${SECRET}@host.example.com`, SECRET]) {
      let message = '';
      try {
        loadConfig({ REDIS_URL: value });
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }
      expect(message).toBe(REDIS_URL_HINT);
      expect(message).not.toContain(SECRET);
    }
  });
});

describe('explicitSslMode', () => {
  const base = 'postgresql://user:pass@ep-example.aws.neon.tech/neondb';

  it('spells out verify-full for the modes pg already treats as verify-full', () => {
    expect(explicitSslMode(`${base}?sslmode=require&channel_binding=require`)).toBe(`${base}?sslmode=verify-full&channel_binding=require`);
    expect(explicitSslMode(`${base}?channel_binding=require&sslmode=prefer`)).toBe(`${base}?channel_binding=require&sslmode=verify-full`);
    expect(explicitSslMode(`${base}?sslmode=verify-ca`)).toBe(`${base}?sslmode=verify-full`);
  });

  it('leaves other settings untouched', () => {
    for (const url of [
      base,
      `${base}?sslmode=disable`,
      `${base}?sslmode=verify-full`,
      `${base}?uselibpqcompat=true&sslmode=require`,
      `${base}?sslmode=requirement`,
    ]) {
      expect(explicitSslMode(url)).toBe(url);
    }
  });
});
