import { afterEach, describe, expect, it } from 'vitest';
import { DRAFT_TTL_MS, clearAuthDraft, draftFromIdentifier, readAuthDraft, setAuthDraft } from '@/lib/authDraft';

const T0 = Date.parse('2026-12-10T10:00:00.000Z');
const ticket = { signupToken: 'signup-token-0123456789', email: 'riya@example.com', name: 'Riya Sen', suggestedUsername: 'riya.sen' };

afterEach(() => {
  clearAuthDraft();
});

describe('auth draft store', () => {
  it('keeps drafts per target in memory', () => {
    setAuthDraft('signup', { username: 'riya', password: 'trip2026' }, T0);
    setAuthDraft('login', { identifier: 'riya@example.com' }, T0);
    expect(readAuthDraft('signup', T0)).toEqual({ username: 'riya', password: 'trip2026' });
    expect(readAuthDraft('login', T0)).toEqual({ identifier: 'riya@example.com' });
    expect(readAuthDraft('forgot', T0)).toBeNull();
  });

  it('reads without consuming so repeated renders see the same draft', () => {
    setAuthDraft('signup', { google: ticket }, T0);
    expect(readAuthDraft('signup', T0)).toEqual({ google: ticket });
    expect(readAuthDraft('signup', T0 + 1000)).toEqual({ google: ticket });
  });

  it('returns copies so callers cannot change the stored draft', () => {
    const source = { email: 'riya@example.com' };
    setAuthDraft('signup', source, T0);
    source.email = 'changed@example.com';
    const read = readAuthDraft('signup', T0);
    if (read) read.email = 'mutated@example.com';
    expect(readAuthDraft('signup', T0)).toEqual({ email: 'riya@example.com' });
  });

  it('expires old drafts', () => {
    setAuthDraft('signup', { password: 'trip2026' }, T0);
    expect(readAuthDraft('signup', T0 + DRAFT_TTL_MS)).not.toBeNull();
    expect(readAuthDraft('signup', T0 + DRAFT_TTL_MS + 1)).toBeNull();
    expect(readAuthDraft('signup', T0)).toBeNull();
  });

  it('clears one target or everything', () => {
    setAuthDraft('signup', { username: 'riya' }, T0);
    setAuthDraft('login', { identifier: 'riya' }, T0);
    clearAuthDraft('signup');
    expect(readAuthDraft('signup', T0)).toBeNull();
    expect(readAuthDraft('login', T0)).not.toBeNull();
    clearAuthDraft();
    expect(readAuthDraft('login', T0)).toBeNull();
  });
});

describe('draftFromIdentifier', () => {
  it('puts an email into the email field', () => {
    expect(draftFromIdentifier('  Riya@Example.com ', 'trip2026')).toEqual({ email: 'riya@example.com', password: 'trip2026' });
  });

  it('puts anything else into the username field', () => {
    expect(draftFromIdentifier('@Riya.Sen', 'trip2026')).toEqual({ username: 'riya.sen', password: 'trip2026' });
  });

  it('skips empty values', () => {
    expect(draftFromIdentifier('   ')).toEqual({});
    expect(draftFromIdentifier('riya')).toEqual({ username: 'riya' });
  });
});
