import { describe, expect, it } from 'vitest';
import { authHref, safeNext } from '@/lib/nextPath';

describe('safeNext', () => {
  it.each([
    ['/', '/'],
    ['/new', '/new'],
    ['/t/trip-1/expenses', '/t/trip-1/expenses'],
    ['/j/GOA123?email=neha%40example.com', '/j/GOA123?email=neha%40example.com'],
    ['/profile#upi', '/profile#upi'],
  ])('keeps the internal path %s', (input, expected) => {
    expect(safeNext(input)).toBe(expected);
  });

  it.each([
    ['nothing', null],
    ['undefined', undefined],
    ['an empty string', ''],
    ['an absolute URL', 'https://evil.example/steal'],
    ['a protocol relative URL', '//evil.example'],
    ['a backslash trick', '/\\evil.example'],
    ['a javascript URL', 'javascript:alert(1)'],
    ['a relative path', 'trips'],
    ['a tab smuggled into the host', '/\t/evil.example'],
    ['a newline', '/new\nSet-Cookie: x'],
    ['a very long path', `/${'a'.repeat(600)}`],
    ['the login page', '/login'],
    ['the sign up page with a query', '/signup?next=/new'],
    ['a nested forgot page', '/forgot/again'],
  ])('falls back to home for %s', (_label, input) => {
    expect(safeNext(input)).toBe('/');
  });

  it('does not confuse paths that only start like an auth page', () => {
    expect(safeNext('/loginhelp')).toBe('/loginhelp');
  });
});

describe('authHref', () => {
  it('omits the default next path', () => {
    expect(authHref('/login', '/')).toBe('/login');
  });

  it('carries the next path and extra parameters', () => {
    expect(authHref('/signup', '/j/GOA123', { email: 'neha@example.com' })).toBe('/signup?next=%2Fj%2FGOA123&email=neha%40example.com');
  });

  it('drops empty extras and unsafe next paths', () => {
    expect(authHref('/login', '//evil.example', { email: null, other: '' })).toBe('/login');
    expect(authHref('/forgot', '/t/trip-1', { email: undefined })).toBe('/forgot?next=%2Ft%2Ftrip-1');
  });
});
