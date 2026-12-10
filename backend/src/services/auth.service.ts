import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  normaliseUsername,
  usernameProblem,
  type OtpRequestPurpose,
  type OtpSentDto,
  type PasswordResetTicketDto,
  type UsernameCheckDto,
} from '@tripsplit/shared';
import { AccountNotFoundError, BadRequestError, ConflictError, UnauthorizedError } from '../core/errors';
import type { PasswordHasher } from '../core/passwords';
import type { Db } from '../db/client';
import { users } from '../db/schema';
import type { KeyValueStore } from '../infra/store/key-value-store';
import { parseJson } from '../utils/json';
import { EMAIL_TAKEN, USERNAME_TAKEN, type AccountService, type CreatedAccount } from './account.service';
import type { GuestMergeService } from './guest-merge.service';
import { OTP_TTL_SECONDS, type OtpService } from './otp.service';
import type { RefreshedSession, SessionService, StartedSession } from './session.service';
import type { UsernameIndex } from './username-index.service';

export interface SignupStart {
  name: string;
  username: string;
  email: string;
  password: string;
}

export interface EmailCode {
  email: string;
  code: string;
  guestToken?: string;
}

export interface LoginInput {
  identifier: string;
  password: string;
  guestToken?: string;
}

const pendingSignupSchema = z.object({
  name: z.string(),
  username: z.string(),
  email: z.string(),
  passwordHash: z.string(),
});

const SIGNUP_TTL_SECONDS = OTP_TTL_SECONDS;
const RESET_TTL_SECONDS = 10 * 60;
const NO_PASSWORD = 'This account uses Google or an email code to sign in';
const WRONG_PASSWORD = 'Incorrect password';
const SIGNUP_EXPIRED = 'Your sign up expired. Please start again.';
const RESET_EXPIRED = 'This reset has expired. Ask for a new code.';

export class AuthService {
  constructor(
    private readonly db: Db,
    private readonly store: KeyValueStore,
    private readonly accounts: AccountService,
    private readonly sessions: SessionService,
    private readonly otp: OtpService,
    private readonly passwords: PasswordHasher,
    private readonly merger: GuestMergeService,
    private readonly usernames: UsernameIndex,
  ) {}

  checkUsername(raw: string): UsernameCheckDto {
    const username = normaliseUsername(raw);
    const problem = usernameProblem(username);
    if (problem) return { username, available: false, reason: problem, suggestions: [] };
    if (this.usernames.isTaken(username)) {
      return { username, available: false, reason: USERNAME_TAKEN, suggestions: this.usernames.suggest(username, 3) };
    }
    return { username, available: true, reason: null, suggestions: [] };
  }

  async startSignup(input: SignupStart): Promise<OtpSentDto> {
    if (this.usernames.isTaken(input.username)) throw new ConflictError(USERNAME_TAKEN, { username: USERNAME_TAKEN });
    if (await this.accounts.byEmail(input.email)) throw new ConflictError(EMAIL_TAKEN, { email: EMAIL_TAKEN });
    const passwordHash = await this.passwords.hash(input.password);
    const sent = await this.otp.send('SIGNUP', input.email, input.name);
    const pending = { name: input.name, username: input.username, email: input.email, passwordHash };
    await this.store.set(this.signupKey(input.email), JSON.stringify(pending), { ttlSeconds: SIGNUP_TTL_SECONDS });
    return sent;
  }

  async verifySignup(input: EmailCode): Promise<StartedSession> {
    await this.otp.verify('SIGNUP', input.email, input.code);
    const pending = pendingSignupSchema.safeParse(parseJson(await this.store.get(this.signupKey(input.email))));
    if (!pending.success) throw new BadRequestError(SIGNUP_EXPIRED);
    if (await this.accounts.byEmail(pending.data.email)) throw new ConflictError(EMAIL_TAKEN, { email: EMAIL_TAKEN });
    const created = await this.accounts.create({ ...pending.data, googleId: null }, input.guestToken);
    await this.store.del(this.signupKey(input.email));
    return this.welcome(created);
  }

  async login(input: LoginInput): Promise<StartedSession> {
    const user = await this.accounts.byIdentifier(input.identifier);
    if (!user || user.isDemo) throw new AccountNotFoundError();
    if (!user.passwordHash) throw new BadRequestError(NO_PASSWORD, { password: NO_PASSWORD });
    if (!(await this.passwords.verify(input.password, user.passwordHash))) {
      throw new UnauthorizedError(WRONG_PASSWORD, { password: WRONG_PASSWORD });
    }
    return this.signIn(user.id, input.guestToken);
  }

  async requestOtp(email: string, purpose: OtpRequestPurpose): Promise<OtpSentDto> {
    const user = await this.accounts.byEmail(email);
    if (!user) throw new AccountNotFoundError();
    return this.otp.send(purpose, email, user.name);
  }

  async loginWithOtp(input: EmailCode): Promise<StartedSession> {
    const user = await this.accounts.byEmail(input.email);
    if (!user) throw new AccountNotFoundError();
    await this.otp.verify('LOGIN', input.email, input.code);
    await this.accounts.markEmailVerified(user);
    return this.signIn(user.id, input.guestToken);
  }

  async verifyReset(email: string, code: string): Promise<PasswordResetTicketDto> {
    const user = await this.accounts.byEmail(email);
    if (!user) throw new AccountNotFoundError();
    await this.otp.verify('RESET', email, code);
    const resetToken = randomBytes(32).toString('base64url');
    await this.store.set(this.resetKey(resetToken), user.id, { ttlSeconds: RESET_TTL_SECONDS });
    return { resetToken, expiresInSeconds: RESET_TTL_SECONDS };
  }

  async resetPassword(resetToken: string, password: string): Promise<StartedSession> {
    const userId = await this.store.take(this.resetKey(resetToken));
    if (!userId) throw new BadRequestError(RESET_EXPIRED);
    const passwordHash = await this.passwords.hash(password);
    const [user] = await this.db.update(users).set({ passwordHash, emailVerified: true }).where(eq(users.id, userId)).returning();
    if (!user) throw new AccountNotFoundError();
    return this.sessions.start(user, 'PASSWORD_CHANGED');
  }

  refresh(refreshToken: string): Promise<RefreshedSession> {
    return this.sessions.refresh(refreshToken);
  }

  async logout(userId: string | null, refreshToken: string | null): Promise<void> {
    const owner = userId ?? (refreshToken ? await this.sessions.ownerOf(refreshToken) : null);
    if (owner) await this.sessions.end(owner);
  }

  async signIn(userId: string, guestToken: string | undefined): Promise<StartedSession> {
    const merged = await this.merger.merge(userId, guestToken);
    const user = await this.accounts.byId(userId);
    if (!user) throw new AccountNotFoundError();
    return this.sessions.start(user, 'SIGNED_IN_ELSEWHERE', merged);
  }

  welcome(created: CreatedAccount): Promise<StartedSession> {
    return this.sessions.start(created.user, 'SIGNED_IN_ELSEWHERE', created.mergedTrips);
  }

  private signupKey(email: string): string {
    return `signup:${email}`;
  }

  private resetKey(token: string): string {
    return `reset:${token}`;
  }
}
