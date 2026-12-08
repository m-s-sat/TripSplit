import { afterEach, describe, expect, it, vi } from 'vitest';
import { cn } from '@/lib/cn';
import { uuid } from '@/lib/id';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('cn', () => {
  it('joins truthy class names with single spaces', () => {
    expect(cn('a', 'b', 'c')).toBe('a b c');
  });

  it('drops false, null, undefined and empty strings', () => {
    const active = false;
    expect(cn('base', active && 'active', null, undefined, '', 'end')).toBe('base end');
    expect(cn()).toBe('');
  });
});

describe('uuid', () => {
  it('returns unique version 4 UUIDs from the native generator', () => {
    const ids = Array.from({ length: 50 }, () => uuid());
    for (const id of ids) expect(id).toMatch(UUID_V4);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('builds a version 4 UUID from random bytes when randomUUID is missing', () => {
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes: Uint8Array) => bytes.fill(0xff),
    });
    expect(uuid()).toBe('ffffffff-ffff-4fff-bfff-ffffffffffff');
  });

  it('sets the version and variant bits on all zero bytes', () => {
    vi.stubGlobal('crypto', {
      randomUUID: undefined,
      getRandomValues: (bytes: Uint8Array) => bytes.fill(0),
    });
    expect(uuid()).toBe('00000000-0000-4000-8000-000000000000');
  });

  it('produces well formed ids from varied random bytes', () => {
    let seed = 7;
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes: Uint8Array) => {
        for (let i = 0; i < bytes.length; i++) {
          seed = (seed * 1103515245 + 12345) % 2147483648;
          bytes[i] = seed & 0xff;
        }
        return bytes;
      },
    });
    for (let i = 0; i < 20; i++) expect(uuid()).toMatch(UUID_V4);
  });
});

describe('API_URL', () => {
  it('defaults to the local backend', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', undefined);
    const { API_URL } = await import('@/lib/config');
    expect(API_URL).toBe('http://localhost:4000');
  });

  it('uses the configured URL without a trailing slash', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.test/');
    const { API_URL } = await import('@/lib/config');
    expect(API_URL).toBe('https://api.example.test');
  });

  it('keeps a configured URL that has no trailing slash', async () => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', 'https://api.example.test');
    const { API_URL } = await import('@/lib/config');
    expect(API_URL).toBe('https://api.example.test');
  });
});
