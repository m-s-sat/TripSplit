import { randomBytes, randomInt } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { normaliseEmail, usernameProblem, usernameSeed, type GoogleAuthResult } from '@tripsplit/shared';
import { BadRequestError, ConflictError } from '../core/errors';
import type { Db } from '../db/client';
import { users } from '../db/schema';
import { assertVerifiedEmail, type GoogleVerifier } from '../infra/google/google-verifier';
import type { KeyValueStore } from '../infra/store/key-value-store';
import { parseJson } from '../utils/json';
import { EMAIL_TAKEN, type AccountService } from './account.service';
import type { AuthService } from './auth.service';
import type { StartedSession } from './session.service';
import type { UsernameIndex } from './username-index.service';

export interface GoogleOutcome {
  result: GoogleAuthResult;
  refreshToken: string | null;
}

export interface GoogleSignupInput {
  signupToken: string;
  username: string;
  name: string;
  guestToken?: string;
}

const pendingSchema = z.object({ sub: z.string().min(1), email: z.string().min(3), name: z.string() });

const SIGNUP_TTL_SECONDS = 15 * 60;
const SIGNUP_EXPIRED = 'This Google sign up expired. Please continue with Google again.';
const GOOGLE_TAKEN = 'That Google account is already linked to another TripSplit account';

export class GoogleAuthService {
  constructor(
    private readonly db: Db,
    private readonly store: KeyValueStore,
    private readonly google: GoogleVerifier,
    private readonly accounts: AccountService,
    private readonly auth: AuthService,
    private readonly usernames: UsernameIndex,
  ) {}

  async authenticate(credential: string, guestToken: string | undefined): Promise<GoogleOutcome> {
    const profile = assertVerifiedEmail(await this.google.verify(credential));
    const email = normaliseEmail(profile.email);

    const linked = await this.accounts.byGoogleId(profile.sub);
    if (linked) return this.sessionOutcome(await this.auth.signIn(linked.id, guestToken), false);

    const byEmail = await this.accounts.byEmail(email);
    if (byEmail) {
      await this.db.update(users).set({ googleId: profile.sub, emailVerified: true }).where(eq(users.id, byEmail.id));
      return this.sessionOutcome(await this.auth.signIn(byEmail.id, guestToken), true);
    }

    const signupToken = randomBytes(24).toString('base64url');
    const name = profile.name.trim().slice(0, 40) || email.split('@')[0];
    await this.store.set(this.signupKey(signupToken), JSON.stringify({ sub: profile.sub, email, name }), {
      ttlSeconds: SIGNUP_TTL_SECONDS,
    });
    return {
      result: { kind: 'SIGNUP', signupToken, email, name, suggestedUsername: this.suggestUsername(email) },
      refreshToken: null,
    };
  }

  async signup(input: GoogleSignupInput): Promise<StartedSession> {
    const key = this.signupKey(input.signupToken);
    const pending = pendingSchema.safeParse(parseJson(await this.store.get(key)));
    if (!pending.success) throw new BadRequestError(SIGNUP_EXPIRED);
    if (await this.accounts.byGoogleId(pending.data.sub)) throw new ConflictError(GOOGLE_TAKEN);
    if (await this.accounts.byEmail(pending.data.email)) throw new ConflictError(EMAIL_TAKEN, { email: EMAIL_TAKEN });
    const created = await this.accounts.create(
      { name: input.name, username: input.username, email: pending.data.email, passwordHash: null, googleId: pending.data.sub },
      input.guestToken,
    );
    await this.store.del(key);
    return this.auth.welcome(created);
  }

  private suggestUsername(email: string): string {
    const seed = usernameSeed(email);
    if (usernameProblem(seed) === null && !this.usernames.isTaken(seed)) return seed;
    return this.usernames.suggest(seed, 1)[0] ?? `traveller${randomInt(1000, 100_000)}`;
  }

  private sessionOutcome(started: StartedSession, linked: boolean): GoogleOutcome {
    return { result: { kind: 'SESSION', session: started.session, linked }, refreshToken: started.refreshToken };
  }

  private signupKey(token: string): string {
    return `google:signup:${token}`;
  }
}
