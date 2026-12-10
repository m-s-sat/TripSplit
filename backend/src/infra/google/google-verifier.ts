import { createPublicKey, type JsonWebKey, type KeyObject } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { BadRequestError, ServiceUnavailableError } from '../../core/errors';

export interface GoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string | null;
}

export interface GoogleVerifier {
  verify(credential: string): Promise<GoogleProfile>;
}

export const GOOGLE_NOT_SET_UP = 'Google sign in is not set up on this server';
export const GOOGLE_UNVERIFIED_EMAIL = 'Your Google email is not verified yet. Verify it with Google or sign up with your email instead.';
const GOOGLE_REJECTED = 'We could not verify your Google sign in. Please try again.';
const CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const ISSUERS: [string, ...string[]] = ['accounts.google.com', 'https://accounts.google.com'];
const DEFAULT_CACHE_SECONDS = 3600;
const REFETCH_GAP_MS = 60_000;

const jwksSchema = z.object({
  keys: z.array(
    z
      .object({
        kid: z.string().min(1),
        kty: z.string(),
        n: z.string().optional(),
        e: z.string().optional(),
        alg: z.string().optional(),
        use: z.string().optional(),
      })
      .loose(),
  ),
});

const claimsSchema = z.object({
  sub: z.string().min(1),
  email: z.string().min(3),
  email_verified: z.union([z.boolean(), z.enum(['true', 'false'])]).optional(),
  name: z.string().optional(),
  given_name: z.string().optional(),
  picture: z.string().optional(),
});

export function assertVerifiedEmail(profile: GoogleProfile): GoogleProfile {
  if (!profile.emailVerified) throw new BadRequestError(GOOGLE_UNVERIFIED_EMAIL);
  return profile;
}

function maxAgeSeconds(cacheControl: string | null): number {
  const match = cacheControl?.match(/max-age=(\d+)/i);
  const seconds = match ? Number(match[1]) : NaN;
  return Number.isFinite(seconds) && seconds > 0 ? seconds : DEFAULT_CACHE_SECONDS;
}

export class GoogleIdTokenVerifier implements GoogleVerifier {
  private keys = new Map<string, KeyObject>();
  private expiresAt = 0;
  private loadedAt = 0;
  private pending: Promise<void> | null = null;

  constructor(
    private readonly clientId: string,
    private readonly fetcher: typeof fetch = fetch,
    private readonly now: () => number = Date.now,
  ) {}

  async verify(credential: string): Promise<GoogleProfile> {
    const decoded = jwt.decode(credential, { complete: true });
    const kid = decoded && typeof decoded.header.kid === 'string' ? decoded.header.kid : null;
    if (!kid) throw new BadRequestError(GOOGLE_REJECTED);
    const key = await this.key(kid);
    if (!key) throw new BadRequestError(GOOGLE_REJECTED);

    let payload: unknown;
    try {
      payload = jwt.verify(credential, key, { algorithms: ['RS256'], audience: this.clientId, issuer: ISSUERS });
    } catch {
      throw new BadRequestError(GOOGLE_REJECTED);
    }
    const claims = claimsSchema.safeParse(payload);
    if (!claims.success) throw new BadRequestError(GOOGLE_REJECTED);
    const data = claims.data;
    return assertVerifiedEmail({
      sub: data.sub,
      email: data.email,
      emailVerified: data.email_verified === true || data.email_verified === 'true',
      name: data.name ?? data.given_name ?? data.email.split('@')[0],
      picture: data.picture ?? null,
    });
  }

  private async key(kid: string): Promise<KeyObject | null> {
    if (this.now() >= this.expiresAt) await this.refresh();
    const known = this.keys.get(kid);
    if (known || this.now() - this.loadedAt < REFETCH_GAP_MS) return known ?? null;
    await this.refresh();
    return this.keys.get(kid) ?? null;
  }

  private refresh(): Promise<void> {
    if (!this.pending) {
      this.pending = this.load().finally(() => {
        this.pending = null;
      });
    }
    return this.pending;
  }

  private async load(): Promise<void> {
    let response: Response;
    try {
      response = await this.fetcher(CERTS_URL);
    } catch {
      throw new ServiceUnavailableError('Google sign in is not reachable right now. Please try again in a minute.');
    }
    if (!response.ok) throw new ServiceUnavailableError('Google sign in is not reachable right now. Please try again in a minute.');
    const parsed = jwksSchema.safeParse(await response.json());
    if (!parsed.success) throw new ServiceUnavailableError('Google sign in sent an unexpected answer. Please try again.');
    const keys = new Map<string, KeyObject>();
    for (const jwk of parsed.data.keys) {
      try {
        const material: JsonWebKey = { ...jwk };
        keys.set(jwk.kid, createPublicKey({ key: material, format: 'jwk' }));
      } catch {
        continue;
      }
    }
    this.keys = keys;
    this.loadedAt = this.now();
    this.expiresAt = this.now() + maxAgeSeconds(response.headers.get('cache-control')) * 1000;
  }
}

export class DisabledGoogleVerifier implements GoogleVerifier {
  async verify(_credential: string): Promise<GoogleProfile> {
    throw new BadRequestError(GOOGLE_NOT_SET_UP);
  }
}
