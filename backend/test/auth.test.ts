import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  usernameProblem,
  type AccountDto,
  type ApiErrorBody,
  type GoogleAuthResult,
  type OtpSentDto,
  type PasswordResetTicketDto,
  type SessionDto,
  type TripSummaryDto,
  type UsernameCheckDto,
} from '@tripsplit/shared';
import { users } from '../src/db/schema';
import {
  PASSWORD,
  account,
  appPost,
  client,
  config,
  latestCode,
  refreshCookie,
  setup,
  tripInput,
  uniqueHandle,
  type TestContext,
} from './helpers';

let ctx: TestContext;

beforeAll(async () => {
  ctx = await setup();
});

afterAll(async () => {
  await ctx.database.close();
});

function errorOf(res: request.Response): ApiErrorBody['error'] {
  const body: ApiErrorBody = res.body;
  return body.error;
}

function wrongCode(code: string): string {
  return code === '000000' ? '111111' : '000000';
}

async function startSignup(name = 'Asha') {
  const username = uniqueHandle(name);
  const email = `${username}@example.com`;
  const res = await client(ctx.app).post('/api/auth/signup', { name, username, email, password: PASSWORD });
  return { res, username, email };
}

async function checkUsername(value: string): Promise<UsernameCheckDto> {
  const res = await request(ctx.app).get('/api/auth/username').query({ username: value });
  expect(res.status).toBe(200);
  const body: UsernameCheckDto = res.body;
  return body;
}

async function login(identifier: string, password = PASSWORD, guestToken?: string) {
  return client(ctx.app).post('/api/auth/login', { identifier, password, guestToken });
}

async function googleAccount(credential: string, email: string, name = 'Gita') {
  ctx.google.register(credential, { sub: `sub-${credential}`, email, emailVerified: true, name, picture: null });
  const first = await client(ctx.app).post('/api/auth/google', { credential });
  const result: GoogleAuthResult = first.body;
  if (result.kind !== 'SIGNUP') throw new Error('expected a Google signup');
  const username = uniqueHandle(name);
  const created = await client(ctx.app).post('/api/auth/google/signup', { signupToken: result.signupToken, username, name });
  expect(created.status).toBe(201);
  const session: SessionDto = created.body;
  return { session, username, result };
}

async function legacyGuest(name: string, upiId: string | null = null) {
  const id = randomUUID();
  const [row] = await ctx.container.db.insert(users).values({ id, name, upiId }).returning();
  await ctx.container.trips.createRecords(row, tripInput(`${name} Trip`));
  const token = jwt.sign({}, config.jwtSecret, { subject: id, expiresIn: '180d', algorithm: 'HS256' });
  return { id, token };
}

describe('username check', () => {
  it('says a fresh valid username is free', async () => {
    expect(await checkUsername('  @Fresh.Name ')).toEqual({ username: 'fresh.name', available: true, reason: null, suggestions: [] });
  });

  it('offers free suggestions for a taken username', async () => {
    const riya = await account(ctx, 'Riya');
    const check = await checkUsername(riya.username.toUpperCase());
    expect(check.available).toBe(false);
    expect(check.reason).toBe('That username is taken');
    expect(check.suggestions).toHaveLength(3);
    expect(new Set(check.suggestions).size).toBe(3);
    for (const suggestion of check.suggestions) {
      expect(usernameProblem(suggestion)).toBeNull();
      expect(suggestion).not.toBe(riya.username);
      expect((await checkUsername(suggestion)).available).toBe(true);
    }
  });

  it('explains reserved and invalid usernames without suggestions', async () => {
    expect(await checkUsername('admin')).toEqual({
      username: 'admin',
      available: false,
      reason: 'That username is reserved',
      suggestions: [],
    });
    expect((await checkUsername('1abc')).reason).toBe('Start with a letter');
    expect((await checkUsername('ab')).reason).toMatch(/at least 3/);
    expect((await checkUsername('no spaces')).reason).toMatch(/letters, numbers/);
    expect((await request(ctx.app).get('/api/auth/username')).status).toBe(400);
  });
});

describe('signup', () => {
  it('creates a verified account and sets an http only refresh cookie', async () => {
    const { res, username, email } = await startSignup('Meher');
    expect(res.status).toBe(201);
    const sent: OtpSentDto = res.body;
    expect(sent).toEqual({ email, purpose: 'SIGNUP', expiresInSeconds: 600, resendInSeconds: 60 });
    expect(ctx.mailer.latest(email)?.subject).toMatch(/verification code$/);

    const verified = await client(ctx.app).post('/api/auth/signup/verify', {
      email: email.toUpperCase(),
      code: latestCode(ctx.mailer, email),
    });
    expect(verified.status).toBe(201);
    const session: SessionDto = verified.body;
    expect(session.user).toMatchObject({ name: 'Meher', username, email, hasPassword: true, googleLinked: false, upiId: null });
    expect(session.mergedTrips).toBe(0);
    expect(Date.parse(session.expiresAt)).toBeGreaterThan(Date.now());
    const header = String(verified.headers['set-cookie']);
    expect(header).toContain('tripsplit_rt=');
    expect(header).toContain('HttpOnly');
    expect(header).toContain('Path=/api/auth');
    expect(header).toContain('SameSite=Lax');
    const me = await client(ctx.app, session.accessToken).get('/api/me');
    const body: AccountDto = me.body;
    expect(body).toEqual(session.user);
  });

  it('burns the code after five wrong tries', async () => {
    const { email } = await startSignup();
    const code = latestCode(ctx.mailer, email);
    for (let attempt = 1; attempt <= 4; attempt++) {
      const res = await client(ctx.app).post('/api/auth/signup/verify', { email, code: wrongCode(code) });
      expect(res.status).toBe(400);
      expect(errorOf(res).fields?.code).toMatch(`${5 - attempt} tr`);
    }
    const last = await client(ctx.app).post('/api/auth/signup/verify', { email, code: wrongCode(code) });
    expect(errorOf(last).fields?.code).toMatch(/now expired/);
    const burned = await client(ctx.app).post('/api/auth/signup/verify', { email, code });
    expect(burned.status).toBe(400);
    expect(errorOf(burned).fields?.code).toMatch(/expired/);
  });

  it('expires codes after ten minutes', async () => {
    const { email } = await startSignup();
    const code = latestCode(ctx.mailer, email);
    ctx.clock.advance(10 * 60_000 + 1000);
    const res = await client(ctx.app).post('/api/auth/signup/verify', { email, code });
    expect(res.status).toBe(400);
    expect(errorOf(res).message).toMatch(/expired/);
  });

  it('rejects a duplicate email or username', async () => {
    const taken = await account(ctx, 'Kabir');
    const sameEmail = await client(ctx.app).post('/api/auth/signup', {
      name: 'Kabir',
      username: uniqueHandle('kabir'),
      email: taken.email.toUpperCase(),
      password: PASSWORD,
    });
    expect(sameEmail.status).toBe(409);
    expect(errorOf(sameEmail).fields?.email).toBe('An account with this email already exists. Sign in instead.');
    const sameName = await client(ctx.app).post('/api/auth/signup', {
      name: 'Kabir',
      username: `@${taken.username}`,
      email: 'someone.else@example.com',
      password: PASSWORD,
    });
    expect(sameName.status).toBe(409);
    expect(errorOf(sameName).fields?.username).toBeTruthy();
  });

  it('makes people wait before sending another code', async () => {
    const { res, username, email } = await startSignup();
    expect(res.status).toBe(201);
    const first = latestCode(ctx.mailer, email);
    const again = await client(ctx.app).post('/api/auth/signup', { name: 'Asha', username, email, password: PASSWORD });
    expect(again.status).toBe(429);
    expect(errorOf(again).code).toBe('RATE_LIMITED');
    expect(errorOf(again).message).toMatch(/wait \d+ seconds?/);
    ctx.clock.advance(61_000);
    const resent = await client(ctx.app).post('/api/auth/signup', { name: 'Asha', username, email, password: PASSWORD });
    expect(resent.status).toBe(201);
    const second = latestCode(ctx.mailer, email);
    if (second !== first) expect((await client(ctx.app).post('/api/auth/signup/verify', { email, code: first })).status).toBe(400);
    expect((await client(ctx.app).post('/api/auth/signup/verify', { email, code: second })).status).toBe(201);
  });
});

describe('login', () => {
  it('signs in by username or email', async () => {
    const neha = await account(ctx, 'Neha');
    for (const identifier of [neha.username, `@${neha.username.toUpperCase()}`, neha.email.toUpperCase()]) {
      const res = await login(identifier);
      expect(res.status).toBe(200);
      const session: SessionDto = res.body;
      expect(session.user.id).toBe(neha.userId);
      expect(refreshCookie(res)).toBeTruthy();
    }
  });

  it('explains a wrong password and an unknown account', async () => {
    const neha = await account(ctx, 'Neha');
    const wrong = await login(neha.username, 'not-it-123');
    expect(wrong.status).toBe(401);
    expect(errorOf(wrong)).toMatchObject({ code: 'UNAUTHORIZED', fields: { password: 'Incorrect password' } });
    for (const identifier of ['nobody_here', 'nobody@example.com']) {
      const unknown = await login(identifier);
      expect(unknown.status).toBe(404);
      expect(errorOf(unknown)).toMatchObject({ code: 'ACCOUNT_NOT_FOUND', message: 'No account found for that username or email' });
    }
  });

  it('points Google only accounts to another way in', async () => {
    const { username } = await googleAccount('google-credential-google-only', 'gita.only@example.com');
    const res = await login(username);
    expect(res.status).toBe(400);
    expect(errorOf(res).fields?.password).toBe('This account uses Google or an email code to sign in');
  });

  it('turns the first device away once a second device signs in', async () => {
    const first = await account(ctx, 'Isha');
    const second = await login(first.username);
    const session: SessionDto = second.body;
    const stale = await client(ctx.app, first.token).get('/api/me');
    expect(stale.status).toBe(401);
    expect(errorOf(stale)).toMatchObject({ code: 'SESSION_REVOKED', message: 'You signed in on another device' });
    expect((await client(ctx.app, session.accessToken).get('/api/me')).status).toBe(200);
  });
});

describe('email codes', () => {
  it('signs in with a code sent by email', async () => {
    const tara = await account(ctx, 'Tara');
    const sent = await client(ctx.app).post('/api/auth/otp', { email: tara.email, purpose: 'LOGIN' });
    expect(sent.status).toBe(200);
    const body: OtpSentDto = sent.body;
    expect(body).toEqual({ email: tara.email, purpose: 'LOGIN', expiresInSeconds: 600, resendInSeconds: 60 });
    expect(ctx.mailer.latest(tara.email)?.subject).toMatch(/sign in code$/);
    const res = await client(ctx.app).post('/api/auth/otp/verify', { email: tara.email, code: latestCode(ctx.mailer, tara.email) });
    expect(res.status).toBe(200);
    const session: SessionDto = res.body;
    expect(session.user.id).toBe(tara.userId);
    expect(refreshCookie(res)).toBeTruthy();
  });

  it('does not send codes to unknown emails', async () => {
    const res = await client(ctx.app).post('/api/auth/otp', { email: 'ghost@example.com', purpose: 'LOGIN' });
    expect(res.status).toBe(404);
    expect(errorOf(res).code).toBe('ACCOUNT_NOT_FOUND');
  });
});

describe('password reset', () => {
  it('sets a new password and signs out every other device', async () => {
    const zoya = await account(ctx, 'Zoya');
    expect((await client(ctx.app).post('/api/auth/otp', { email: zoya.email, purpose: 'RESET' })).status).toBe(200);
    const mail = ctx.mailer.latest(zoya.email);
    expect(mail?.subject).toBe('Reset your TripSplit password');
    const ticket = await client(ctx.app).post('/api/auth/password/verify', { email: zoya.email, code: latestCode(ctx.mailer, zoya.email) });
    expect(ticket.status).toBe(200);
    const { resetToken, expiresInSeconds }: PasswordResetTicketDto = ticket.body;
    expect(expiresInSeconds).toBe(600);

    const reset = await client(ctx.app).post('/api/auth/password/reset', { resetToken, password: 'brandnew42' });
    expect(reset.status).toBe(200);
    expect(refreshCookie(reset)).toBeTruthy();
    const session: SessionDto = reset.body;
    expect((await client(ctx.app, session.accessToken).get('/api/me')).status).toBe(200);

    const old = await client(ctx.app, zoya.token).get('/api/me');
    expect(errorOf(old).code).toBe('SESSION_REVOKED');
    expect(errorOf(await appPost(ctx.app, '/api/auth/refresh', zoya.cookie)).code).toBe('SESSION_REVOKED');
    expect((await login(zoya.username)).status).toBe(401);
    expect((await login(zoya.username, 'brandnew42')).status).toBe(200);
    expect((await client(ctx.app).post('/api/auth/password/reset', { resetToken, password: 'another42x' })).status).toBe(400);
  });
});

describe('refresh and logout', () => {
  it('rotates the cookie and honours the previous one for thirty seconds', async () => {
    const omar = await account(ctx, 'Omar');
    const rotated = await appPost(ctx.app, '/api/auth/refresh', omar.cookie);
    expect(rotated.status).toBe(200);
    const next = refreshCookie(rotated);
    expect(next).toBeTruthy();
    expect(next).not.toBe(omar.cookie);
    const session: SessionDto = rotated.body;
    expect((await client(ctx.app, session.accessToken).get('/api/me')).status).toBe(200);

    const parallel = await appPost(ctx.app, '/api/auth/refresh', omar.cookie);
    expect(parallel.status).toBe(200);
    expect(refreshCookie(parallel)).toBeNull();

    ctx.clock.advance(31_000);
    const late = await appPost(ctx.app, '/api/auth/refresh', omar.cookie);
    expect(late.status).toBe(401);
    expect(errorOf(late).code).toBe('SESSION_REVOKED');
    expect(refreshCookie(late)).toBe('');
    expect((await appPost(ctx.app, '/api/auth/refresh', next)).status).toBe(200);
  });

  it('reports SESSION_REVOKED when another device signed in', async () => {
    const lena = await account(ctx, 'Lena');
    expect((await login(lena.email)).status).toBe(200);
    const res = await appPost(ctx.app, '/api/auth/refresh', lena.cookie);
    expect(res.status).toBe(401);
    expect(errorOf(res).code).toBe('SESSION_REVOKED');
  });

  it('asks for a refresh once the access token expires', async () => {
    const arjun = await account(ctx, 'Arjun');
    ctx.clock.advance(16 * 60_000);
    const res = await client(ctx.app, arjun.token).get('/api/me');
    expect(res.status).toBe(401);
    expect(errorOf(res)).toMatchObject({ code: 'TOKEN_EXPIRED', message: 'Your session needs a refresh' });
    const refreshed = await appPost(ctx.app, '/api/auth/refresh', arjun.cookie);
    const session: SessionDto = refreshed.body;
    expect((await client(ctx.app, session.accessToken).get('/api/me')).status).toBe(200);
  });

  it('needs the app header for refresh and logout', async () => {
    const vik = await account(ctx, 'Vik');
    expect((await request(ctx.app).post('/api/auth/refresh').set('Cookie', vik.cookie)).status).toBe(403);
    expect((await request(ctx.app).post('/api/auth/logout').set('Cookie', vik.cookie)).status).toBe(403);
    expect((await client(ctx.app, vik.token).get('/api/me')).status).toBe(200);
    const noCookie = await appPost(ctx.app, '/api/auth/refresh', null);
    expect(errorOf(noCookie).code).toBe('UNAUTHORIZED');
  });

  it('signs out and clears the cookie', async () => {
    const sam = await account(ctx, 'Sam');
    const res = await appPost(ctx.app, '/api/auth/logout', sam.cookie, sam.token);
    expect(res.status).toBe(204);
    expect(refreshCookie(res)).toBe('');
    expect(errorOf(await client(ctx.app, sam.token).get('/api/me')).code).toBe('UNAUTHORIZED');
    expect(errorOf(await appPost(ctx.app, '/api/auth/refresh', sam.cookie)).code).toBe('UNAUTHORIZED');

    const cookieOnly = await account(ctx, 'Sana');
    expect((await appPost(ctx.app, '/api/auth/logout', cookieOnly.cookie)).status).toBe(204);
    expect((await client(ctx.app, cookieOnly.token).get('/api/me')).status).toBe(401);
  });

  it('does not let an old cookie sign out the newer device', async () => {
    const ravi = await account(ctx, 'Ravi');
    const newer = await login(ravi.username);
    const session: SessionDto = newer.body;
    expect((await appPost(ctx.app, '/api/auth/logout', ravi.cookie)).status).toBe(204);
    expect((await client(ctx.app, session.accessToken).get('/api/me')).status).toBe(200);
  });
});

describe('Google', () => {
  it('creates an account from a signup token and signs straight in next time', async () => {
    ctx.google.register('google-credential-meera', {
      sub: 'sub-meera',
      email: 'Meera.Nair@Gmail.com',
      emailVerified: true,
      name: 'Meera Nair',
      picture: null,
    });
    const first = await client(ctx.app).post('/api/auth/google', { credential: 'google-credential-meera' });
    expect(first.status).toBe(200);
    expect(refreshCookie(first)).toBeNull();
    const result: GoogleAuthResult = first.body;
    if (result.kind !== 'SIGNUP') throw new Error('expected a signup');
    expect(result).toMatchObject({ email: 'meera.nair@gmail.com', name: 'Meera Nair', suggestedUsername: 'meera.nair' });

    const created = await client(ctx.app).post('/api/auth/google/signup', {
      signupToken: result.signupToken,
      username: result.suggestedUsername,
      name: 'Meera',
    });
    expect(created.status).toBe(201);
    expect(refreshCookie(created)).toBeTruthy();
    const session: SessionDto = created.body;
    expect(session.user).toMatchObject({ username: 'meera.nair', email: 'meera.nair@gmail.com', hasPassword: false, googleLinked: true });
    const reused = await client(ctx.app).post('/api/auth/google/signup', {
      signupToken: result.signupToken,
      username: 'meera.n',
      name: 'Meera',
    });
    expect(reused.status).toBe(400);

    const again = await client(ctx.app).post('/api/auth/google', { credential: 'google-credential-meera' });
    const back: GoogleAuthResult = again.body;
    expect(back).toMatchObject({ kind: 'SESSION', linked: false });
    expect(refreshCookie(again)).toBeTruthy();
    if (back.kind === 'SESSION') expect(back.session.user.id).toBe(session.user.id);
  });

  it('links Google to an account with the same email', async () => {
    const dia = await account(ctx, 'Dia');
    ctx.google.register('google-credential-dia', {
      sub: 'sub-dia',
      email: dia.email.toUpperCase(),
      emailVerified: true,
      name: 'Dia G',
      picture: null,
    });
    const res = await client(ctx.app).post('/api/auth/google', { credential: 'google-credential-dia' });
    const result: GoogleAuthResult = res.body;
    expect(result.kind).toBe('SESSION');
    if (result.kind !== 'SESSION') return;
    expect(result.linked).toBe(true);
    expect(result.session.user).toMatchObject({ id: dia.userId, googleLinked: true, hasPassword: true });
    expect(refreshCookie(res)).toBeTruthy();
  });

  it('suggests a free username when the email seed is taken', async () => {
    const taken = await client(ctx.app).post('/api/auth/signup', {
      name: 'Sameer',
      username: 'sameer.k',
      email: 'sameer.other@example.com',
      password: PASSWORD,
    });
    expect(taken.status).toBe(201);
    await client(ctx.app).post('/api/auth/signup/verify', {
      email: 'sameer.other@example.com',
      code: latestCode(ctx.mailer, 'sameer.other@example.com'),
    });
    ctx.google.register('google-credential-sameer', {
      sub: 'sub-sameer',
      email: 'sameer.k@gmail.com',
      emailVerified: true,
      name: 'Sameer',
      picture: null,
    });
    const result: GoogleAuthResult = (await client(ctx.app).post('/api/auth/google', { credential: 'google-credential-sameer' })).body;
    if (result.kind !== 'SIGNUP') throw new Error('expected a signup');
    expect(result.suggestedUsername).not.toBe('sameer.k');
    expect(result.suggestedUsername.startsWith('sameer.k')).toBe(true);
    expect(usernameProblem(result.suggestedUsername)).toBeNull();
  });

  it('refuses unverified Google emails and unknown credentials', async () => {
    ctx.google.register('google-credential-unverified', {
      sub: 'sub-u',
      email: 'u@example.com',
      emailVerified: false,
      name: 'U',
      picture: null,
    });
    const unverified = await client(ctx.app).post('/api/auth/google', { credential: 'google-credential-unverified' });
    expect(unverified.status).toBe(400);
    expect(errorOf(unverified).message).toMatch(/not verified/);
    expect((await client(ctx.app).post('/api/auth/google', { credential: 'google-credential-that-was-never-issued' })).status).toBe(400);
  });
});

describe('guest merge', () => {
  it('moves guest trips into the account on sign in', async () => {
    const owner = await account(ctx, 'Owner');
    const guest = await legacyGuest('Pooja', 'pooja@okaxis');
    const res = await login(owner.username, PASSWORD, guest.token);
    expect(res.status).toBe(200);
    const session: SessionDto = res.body;
    expect(session.mergedTrips).toBe(1);
    expect(session.user.upiId).toBe('pooja@okaxis');
    const trips: TripSummaryDto[] = (await client(ctx.app, session.accessToken).get('/api/trips')).body;
    expect(trips.map((t) => t.name)).toContain('Pooja Trip');
    const left = await ctx.container.db.select().from(users).where(eq(users.id, guest.id));
    expect(left).toHaveLength(0);
  });

  it('upgrades the guest row when the guest signs up', async () => {
    const guest = await legacyGuest('Farah');
    const farah = await account(ctx, 'Farah', guest.token);
    expect(farah.userId).toBe(guest.id);
    expect(farah.mergedTrips).toBe(1);
    const trips: TripSummaryDto[] = (await client(ctx.app, farah.token).get('/api/trips')).body;
    expect(trips.map((t) => t.name)).toEqual(['Farah Trip']);
  });

  it('ignores tokens that are not guest tokens and never accepts guests for the API', async () => {
    const other = await account(ctx, 'Other');
    const me = await account(ctx, 'Mine');
    for (const guestToken of [other.token, 'garbage']) {
      const res = await login(me.username, PASSWORD, guestToken);
      expect(res.status).toBe(200);
      expect((res.body as SessionDto).mergedTrips).toBe(0);
    }
    const guest = await legacyGuest('Old');
    const denied = await client(ctx.app, guest.token).get('/api/me');
    expect(denied.status).toBe(401);
    expect(errorOf(denied).code).toBe('UNAUTHORIZED');
  });
});
