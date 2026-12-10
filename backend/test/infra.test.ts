import { generateKeyPairSync, type JsonWebKey } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { RefreshCookie, parseCookies } from '../src/core/cookies';
import { PasswordHasher } from '../src/core/passwords';
import { TokenService } from '../src/core/tokens';
import { GoogleIdTokenVerifier } from '../src/infra/google/google-verifier';
import { escapeHtml, otpEmail, tripInviteEmail } from '../src/infra/mail/templates';
import { MemoryStore } from '../src/infra/store/memory-store';
import { TestClock } from './helpers';

const EM_DASH = String.fromCharCode(0x2014);

describe('email templates', () => {
  it('writes a subject for each code purpose', () => {
    expect(otpEmail({ purpose: 'SIGNUP', code: '123456', name: 'Asha', minutes: 10 }).subject).toBe(
      '123456 is your TripSplit verification code',
    );
    expect(otpEmail({ purpose: 'LOGIN', code: '123456', name: 'Asha', minutes: 10 }).subject).toBe('123456 is your TripSplit sign in code');
    expect(otpEmail({ purpose: 'RESET', code: '123456', name: 'Asha', minutes: 10 }).subject).toBe('Reset your TripSplit password');
  });

  it('puts the code, expiry and a safety note in the reset email', () => {
    const mail = otpEmail({ purpose: 'RESET', code: '042917', name: 'Asha', minutes: 10 });
    for (const body of [mail.html, mail.text]) {
      expect(body).toContain('042917');
      expect(body).toContain('10 minutes');
      expect(body).toMatch(/Did not ask to reset your password/);
      expect(body).toMatch(/signs you out on every other device/);
    }
    expect(mail.html).toContain('max-width:600px');
    expect(mail.html).toContain('role="presentation"');
    expect(mail.html).toContain('#4338ca');
    expect(mail.html).not.toContain(EM_DASH);
    expect(mail.text).not.toContain(EM_DASH);
  });

  it('escapes everything it interpolates', () => {
    const name = `<script>alert("x")</script> & 'co'`;
    const mail = otpEmail({ purpose: 'SIGNUP', code: '111222', name, minutes: 10 });
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;co&#39;');
    expect(mail.text).toContain(name);

    const invite = tripInviteEmail({
      inviterName: 'Aman <b>',
      tripName: 'Goa "Trip"',
      originLabel: 'Mumbai & Pune',
      destinationLabel: '<Goa>',
      dates: '12 Dec to 17 Dec 2026',
      link: 'https://tripsplit.app/j/ABC123?email=a%40b.co&x="y"',
    });
    expect(invite.subject).toBe('Aman <b> invited you to Goa "Trip" on TripSplit');
    expect(invite.html).toContain('Aman &lt;b&gt;');
    expect(invite.html).toContain('Goa &quot;Trip&quot;');
    expect(invite.html).toContain('Mumbai &amp; Pune to &lt;Goa&gt;');
    expect(invite.html).toContain('href="https://tripsplit.app/j/ABC123?email=a%40b.co&amp;x=&quot;y&quot;"');
    expect(invite.html).not.toMatch(/<b>|<Goa>/);
    expect(invite.text).toContain('https://tripsplit.app/j/ABC123?email=a%40b.co&x="y"');
    expect(escapeHtml(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&#39;');
  });
});

describe('memory store', () => {
  it('expires keys, honours only-if-absent and counts with a ttl', async () => {
    const clock = new TestClock();
    const store = new MemoryStore(clock.now);
    expect(await store.set('a', '1', { ttlSeconds: 10 })).toBe(true);
    expect(await store.set('a', '2', { ttlSeconds: 10, onlyIfAbsent: true })).toBe(false);
    expect(await store.get('a')).toBe('1');
    expect(await store.ttl('a')).toBe(10);
    expect(await store.incr('n', 5)).toBe(1);
    expect(await store.incr('n', 5)).toBe(2);
    clock.advance(6000);
    expect(await store.incr('n', 5)).toBe(1);
    clock.advance(5000);
    expect(await store.get('a')).toBeNull();
    expect(await store.ttl('a')).toBe(0);
    await store.set('t', 'x');
    expect(await store.ttl('t')).toBe(-1);
    expect(await store.take('t')).toBe('x');
    expect(await store.take('t')).toBeNull();
  });

  it('delivers published messages to subscribers', async () => {
    const store = new MemoryStore();
    const seen: string[] = [];
    await store.subscribe('ch', (message) => seen.push(message));
    await store.publish('ch', 'hello');
    await store.publish('other', 'ignored');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(seen).toEqual(['hello']);
  });
});

describe('tokens, passwords and cookies', () => {
  it('tells access, demo, legacy, expired and invalid tokens apart', () => {
    const clock = new TestClock();
    const tokens = new TokenService('a-secret-that-is-long-enough-for-tests', 1, clock.now);
    const access = tokens.signAccess('user-1', 3);
    expect(tokens.verify(access.token)).toEqual({ kind: 'access', userId: 'user-1', version: 3 });
    expect(tokens.verify(tokens.signDemo('demo-1'))).toEqual({ kind: 'demo', userId: 'demo-1' });
    const legacy = jwt.sign({}, 'a-secret-that-is-long-enough-for-tests', { subject: 'guest-1', expiresIn: '180d' });
    expect(tokens.verify(legacy)).toEqual({ kind: 'legacy', userId: 'guest-1' });
    expect(tokens.verify('nonsense')).toEqual({ kind: 'invalid' });
    clock.advance(16 * 60_000);
    expect(tokens.verify(access.token)).toEqual({ kind: 'expired' });
  });

  it('hashes passwords with scrypt and checks them', async () => {
    const hasher = new PasswordHasher();
    const stored = await hasher.hash('trips4ever');
    expect(stored).toMatch(/^scrypt\$16384\$8\$1\$/);
    expect(await hasher.verify('trips4ever', stored)).toBe(true);
    expect(await hasher.verify('trips4never', stored)).toBe(false);
    expect(await hasher.verify('trips4ever', 'bcrypt$whatever')).toBe(false);
  });

  it('parses cookie headers', () => {
    const cookies = parseCookies('a=1; tripsplit_rt=abc.def%3D; b="quoted"');
    expect(cookies.get('tripsplit_rt')).toBe('abc.def=');
    expect(cookies.get('b')).toBe('quoted');
    expect(parseCookies(undefined).size).toBe(0);
    expect(new RefreshCookie({ secure: true, sameSite: 'none', domain: null })).toBeInstanceOf(RefreshCookie);
  });
});

describe('Google id tokens', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk: JsonWebKey = { ...publicKey.export({ format: 'jwk' }), kid: 'key-1', alg: 'RS256', use: 'sig' };
  let fetches = 0;
  const fetcher: typeof fetch = async () => {
    fetches += 1;
    return new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'cache-control': 'public, max-age=600' } });
  };
  const sign = (claims: object, audience = 'client-1') =>
    jwt.sign(claims, privateKey, { algorithm: 'RS256', keyid: 'key-1', audience, issuer: 'https://accounts.google.com', expiresIn: 300 });

  it('verifies a signed Google credential and caches the keys', async () => {
    const verifier = new GoogleIdTokenVerifier('client-1', fetcher);
    const profile = await verifier.verify(sign({ sub: 'g-1', email: 'Asha@Gmail.com', email_verified: true, name: 'Asha' }));
    expect(profile).toEqual({ sub: 'g-1', email: 'Asha@Gmail.com', emailVerified: true, name: 'Asha', picture: null });
    await verifier.verify(sign({ sub: 'g-1', email: 'asha@gmail.com', email_verified: 'true' }));
    expect(fetches).toBe(1);
  });

  it('rejects the wrong audience and unverified emails', async () => {
    const verifier = new GoogleIdTokenVerifier('client-1', fetcher);
    await expect(verifier.verify(sign({ sub: 'g-2', email: 'x@gmail.com', email_verified: true }, 'someone-else'))).rejects.toThrow(
      'We could not verify your Google sign in',
    );
    await expect(verifier.verify(sign({ sub: 'g-3', email: 'y@gmail.com', email_verified: false }))).rejects.toThrow('not verified');
  });
});
