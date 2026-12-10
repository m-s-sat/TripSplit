import { describe, expect, it } from 'vitest';
import {
  looksLikeEmail,
  normaliseEmail,
  normaliseUsername,
  passwordProblem,
  retentionDate,
  usernameProblem,
  usernameSeed,
} from '../src/account';
import { googleSignupSchema, loginSchema, otpLoginSchema, signupStartSchema } from '../src/schemas';
import { PrefixTrie } from '../src/trie';

describe('usernames', () => {
  it('normalises case, spaces and a leading at sign', () => {
    expect(normaliseUsername('  @Aman.K ')).toBe('aman.k');
  });

  it('accepts valid usernames', () => {
    for (const name of ['aman', 'riya_22', 'k.verma', 'abc']) expect(usernameProblem(name)).toBeNull();
  });

  it('explains what is wrong with a username', () => {
    expect(usernameProblem('ab')).toMatch(/at least 3/);
    expect(usernameProblem('a'.repeat(21))).toMatch(/20 characters or fewer/);
    expect(usernameProblem('1aman')).toBe('Start with a letter');
    expect(usernameProblem('aman!')).toMatch(/letters, numbers/);
    expect(usernameProblem('am..an')).toMatch(/Dots/);
    expect(usernameProblem('aman.')).toMatch(/Dots/);
    expect(usernameProblem('admin')).toBe('That username is reserved');
  });

  it('builds a valid seed from an email or a name', () => {
    expect(usernameSeed('Aman.Kumar@gmail.com')).toBe('aman.kumar');
    expect(usernameSeed('42@x.com')).toBe('trip');
    expect(usernameProblem(usernameSeed('Zoë Ölander'))).toBeNull();
  });
});

describe('emails and passwords', () => {
  it('detects emails and lowercases them', () => {
    expect(looksLikeEmail('neha@example.com')).toBe(true);
    expect(looksLikeEmail('neha')).toBe(false);
    expect(looksLikeEmail('neha@example')).toBe(false);
    expect(normaliseEmail(' Neha@Example.COM ')).toBe('neha@example.com');
  });

  it('requires a mix of letters and numbers', () => {
    expect(passwordProblem('short1')).toMatch(/at least 8/);
    expect(passwordProblem('onlyletters')).toBe('Mix letters and numbers');
    expect(passwordProblem('letters123')).toBeNull();
  });

  it('keeps trips for 90 days after they end', () => {
    expect(retentionDate('2026-12-17')).toBe('2027-03-17');
  });
});

describe('account schemas', () => {
  it('normalises the signup form', () => {
    const parsed = signupStartSchema.parse({ name: ' Aman ', username: '@Aman_K', email: 'AMAN@Mail.com ', password: 'goa2026trip' });
    expect(parsed).toEqual({ name: 'Aman', username: 'aman_k', email: 'aman@mail.com', password: 'goa2026trip' });
  });

  it('reports field errors for a bad signup', () => {
    const result = signupStartSchema.safeParse({ name: '', username: 'a', email: 'nope', password: 'x' });
    expect(result.success).toBe(false);
    if (result.success) return;
    const fields = new Set(result.error.issues.map((issue) => issue.path.join('.')));
    expect(fields).toEqual(new Set(['name', 'username', 'email', 'password']));
  });

  it('checks the code format and login identifier', () => {
    expect(otpLoginSchema.safeParse({ email: 'a@b.co', code: '12345' }).success).toBe(false);
    expect(otpLoginSchema.safeParse({ email: 'a@b.co', code: ' 123456 ' }).success).toBe(true);
    expect(loginSchema.safeParse({ identifier: ' ', password: 'x' }).success).toBe(false);
    expect(googleSignupSchema.safeParse({ signupToken: 'short', username: 'aman', name: 'Aman' }).success).toBe(false);
  });
});

describe('prefix trie', () => {
  it('adds, finds and removes words', () => {
    const trie = new PrefixTrie(['aman', 'amar', 'riya']);
    expect(trie.size).toBe(3);
    expect(trie.has('aman')).toBe(true);
    expect(trie.has('ama')).toBe(false);
    expect(trie.add('aman')).toBe(false);
    expect(trie.remove('aman')).toBe(true);
    expect(trie.remove('aman')).toBe(false);
    expect(trie.has('amar')).toBe(true);
    expect(trie.size).toBe(2);
  });

  it('lists words by prefix in order with a limit', () => {
    const trie = new PrefixTrie(['amar', 'aman', 'aman.k', 'amanda', 'riya', 'ama']);
    expect(trie.withPrefix('am', 10)).toEqual(['ama', 'aman', 'aman.k', 'amanda', 'amar']);
    expect(trie.withPrefix('aman', 2)).toEqual(['aman', 'aman.k']);
    expect(trie.withPrefix('zz', 5)).toEqual([]);
    expect(trie.countWithPrefix('ama')).toBe(5);
  });

  it('keeps shorter words when a longer one is removed', () => {
    const trie = new PrefixTrie(['ama', 'amanda']);
    trie.remove('amanda');
    expect(trie.withPrefix('a', 5)).toEqual(['ama']);
    expect(trie.countWithPrefix('aman')).toBe(0);
  });

  it('suggests the first free candidates', () => {
    const trie = new PrefixTrie(['aman', 'aman1', 'aman2']);
    expect(trie.firstMissing(['aman', 'aman1', 'aman2', 'aman3', 'aman3', 'aman4', 'aman5'], 2)).toEqual(['aman3', 'aman4']);
  });
});
