import type { Express } from 'express';
import request from 'supertest';
import { CLIENT_HEADER, CLIENT_HEADER_VALUE, dateOfDay, startOfLocalDay, zonedTimeToIso, type SessionDto } from '@tripsplit/shared';
import { createApp } from '../src/app';
import { testConfig, type AppConfig } from '../src/config';
import { Container } from '../src/container';
import { BadRequestError } from '../src/core/errors';
import { openDatabase, type Database } from '../src/db/client';
import type { Infrastructure } from '../src/infra';
import type { GoogleProfile, GoogleVerifier } from '../src/infra/google/google-verifier';
import { assertVerifiedEmail } from '../src/infra/google/google-verifier';
import { MemoryMailer } from '../src/infra/mail/mailer';
import { MemoryStore } from '../src/infra/store/memory-store';

export const config = testConfig();
export const START = '2026-12-12';
export const END = '2026-12-17';
export const TZ = 'Asia/Kolkata';
export const PASSWORD = 'trips4ever';

export const dayStart = (day: number) => startOfLocalDay(dateOfDay(START, day), TZ);
export const at = (day: number, time = '12:00') => zonedTimeToIso(dateOfDay(START, day), time, TZ);

export class TestClock {
  private offset = 0;

  readonly now = (): number => Date.now() + this.offset;

  advance(ms: number): void {
    this.offset += ms;
  }
}

export class FakeGoogleVerifier implements GoogleVerifier {
  private readonly profiles = new Map<string, GoogleProfile>();

  register(credential: string, profile: GoogleProfile): void {
    this.profiles.set(credential, profile);
  }

  async verify(credential: string): Promise<GoogleProfile> {
    const profile = this.profiles.get(credential);
    if (!profile) throw new BadRequestError('We could not verify your Google sign in. Please try again.');
    return assertVerifiedEmail(profile);
  }
}

export interface TestInfrastructure {
  infra: Infrastructure;
  store: MemoryStore;
  mailer: MemoryMailer;
  google: FakeGoogleVerifier;
  clock: TestClock;
}

export function testInfrastructure(): TestInfrastructure {
  const clock = new TestClock();
  const store = new MemoryStore(clock.now);
  const mailer = new MemoryMailer();
  const google = new FakeGoogleVerifier();
  return { infra: { store, mailer, google, clock: clock.now }, store, mailer, google, clock };
}

export interface TestContext extends TestInfrastructure {
  app: Express;
  database: Database;
  container: Container;
}

export interface AccountContext {
  app: Express;
  mailer: MemoryMailer;
}

export async function setup(overrides: Partial<AppConfig> = {}): Promise<TestContext> {
  const database = await openDatabase({ databaseUrl: null, pgliteDir: null });
  const parts = testInfrastructure();
  const container = new Container(database.db, { ...config, ...overrides }, parts.infra);
  await container.usernames.load();
  return { ...parts, app: createApp(container), database, container };
}

export function client(app: Express, token?: string) {
  const auth = (test: request.Test) => (token ? test.set('Authorization', `Bearer ${token}`) : test);
  return {
    get: (url: string) => auth(request(app).get(url)),
    post: (url: string, body: object = {}) => auth(request(app).post(url)).send(body),
    patch: (url: string, body: object = {}) => auth(request(app).patch(url)).send(body),
    put: (url: string, body: object = {}) => auth(request(app).put(url)).send(body),
    delete: (url: string) => auth(request(app).delete(url)),
  };
}

export function appPost(app: Express, url: string, cookie: string | null, token?: string) {
  let test = request(app).post(url).set(CLIENT_HEADER, CLIENT_HEADER_VALUE);
  if (cookie) test = test.set('Cookie', cookie);
  if (token) test = test.set('Authorization', `Bearer ${token}`);
  return test.send({});
}

export function latestCode(mailer: MemoryMailer, email: string): string {
  const message = mailer.latest(email);
  const match = message?.text.match(/\b(\d{6})\b/);
  if (!match) throw new Error(`no code mailed to ${email}`);
  return match[1];
}

export function refreshCookie(res: request.Response): string | null {
  const header: unknown = res.headers['set-cookie'];
  const cookies = Array.isArray(header) ? header.filter((value): value is string => typeof value === 'string') : [];
  const found = cookies.find((value) => value.startsWith('tripsplit_rt='));
  if (!found) return null;
  const pair = found.split(';')[0];
  return pair === 'tripsplit_rt=' ? '' : pair;
}

export interface TestAccount {
  token: string;
  cookie: string;
  user: SessionDto['user'];
  userId: string;
  username: string;
  email: string;
  password: string;
  mergedTrips: number;
}

let accountCounter = 0;

export function uniqueHandle(name: string): string {
  accountCounter += 1;
  const base = name.toLowerCase().replace(/[^a-z]/g, '') || 'traveller';
  return `${base.slice(0, 12)}${accountCounter}`;
}

export async function account(ctx: AccountContext, name: string, guestToken?: string): Promise<TestAccount> {
  const username = uniqueHandle(name);
  const email = `${username}@example.com`;
  const started = await client(ctx.app).post('/api/auth/signup', { name, username, email, password: PASSWORD });
  if (started.status !== 201) throw new Error(`signup failed: ${started.status} ${JSON.stringify(started.body)}`);
  const verified = await client(ctx.app).post('/api/auth/signup/verify', { email, code: latestCode(ctx.mailer, email), guestToken });
  if (verified.status !== 201) throw new Error(`verify failed: ${verified.status} ${JSON.stringify(verified.body)}`);
  const session: SessionDto = verified.body;
  const cookie = refreshCookie(verified);
  if (!cookie) throw new Error('no refresh cookie');
  return {
    token: session.accessToken,
    cookie,
    user: session.user,
    userId: session.user.id,
    username,
    email,
    password: PASSWORD,
    mergedTrips: session.mergedTrips,
  };
}

export function tripInput(name = 'Goa Getaway') {
  return {
    name,
    originLabel: 'Mumbai',
    destinationLabel: 'Goa',
    startDate: START,
    endDate: END,
    currency: 'INR',
    timezone: TZ,
  };
}
