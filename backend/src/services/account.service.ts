import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { looksLikeEmail, normaliseEmail, normaliseUsername, type AccountDto } from '@tripsplit/shared';
import { ConflictError } from '../core/errors';
import type { Db } from '../db/client';
import { violatedConstraint } from '../db/errors';
import { members, users, type UserRow } from '../db/schema';
import { toAccountDto } from '../mappers/dto';
import type { AccessService } from './access.service';
import type { GuestMergeService } from './guest-merge.service';
import type { UsernameIndex } from './username-index.service';

export interface ProfilePatch {
  name?: string;
  upiId?: string;
}

export interface NewAccount {
  name: string;
  username: string;
  email: string;
  passwordHash: string | null;
  googleId: string | null;
}

export interface CreatedAccount {
  user: UserRow;
  mergedTrips: number;
}

export const EMAIL_TAKEN = 'An account with this email already exists. Sign in instead.';
export const USERNAME_TAKEN = 'That username is taken';
const USERNAME_RACED = 'Someone just took that username';

export class AccountService {
  constructor(
    private readonly db: Db,
    private readonly access: AccessService,
    private readonly usernames: UsernameIndex,
    private readonly merger: GuestMergeService,
  ) {}

  async me(userId: string): Promise<AccountDto> {
    return toAccountDto(await this.access.user(userId));
  }

  async updateProfile(userId: string, input: ProfilePatch): Promise<AccountDto> {
    const current = await this.access.user(userId);
    const patch: { name?: string; upiId?: string | null } = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.upiId !== undefined) patch.upiId = input.upiId === '' ? null : input.upiId;
    if (Object.keys(patch).length === 0) return toAccountDto(current);
    const upiChanged = patch.upiId !== undefined && patch.upiId !== current.upiId;
    const user = await this.db.transaction(async (tx) => {
      const [updated] = await tx.update(users).set(patch).where(eq(users.id, userId)).returning();
      if (upiChanged) {
        await tx
          .update(members)
          .set({ version: sql`${members.version} + 1` })
          .where(eq(members.userId, userId));
      }
      return updated;
    });
    return toAccountDto(user);
  }

  async byId(userId: string): Promise<UserRow | null> {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId));
    return user ?? null;
  }

  async byEmail(email: string): Promise<UserRow | null> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.email, normaliseEmail(email)));
    return user ?? null;
  }

  async byUsername(username: string): Promise<UserRow | null> {
    const [user] = await this.db
      .select()
      .from(users)
      .where(eq(users.username, normaliseUsername(username)));
    return user ?? null;
  }

  async byGoogleId(googleId: string): Promise<UserRow | null> {
    const [user] = await this.db.select().from(users).where(eq(users.googleId, googleId));
    return user ?? null;
  }

  byIdentifier(identifier: string): Promise<UserRow | null> {
    return looksLikeEmail(identifier) ? this.byEmail(identifier) : this.byUsername(identifier);
  }

  async create(input: NewAccount, guestToken: string | undefined): Promise<CreatedAccount> {
    if (this.usernames.isTaken(input.username)) throw new ConflictError(USERNAME_TAKEN, { username: USERNAME_TAKEN });
    const guest = await this.merger.guestFrom(guestToken);
    const values = {
      name: input.name,
      username: input.username,
      email: input.email,
      passwordHash: input.passwordHash,
      googleId: input.googleId,
      emailVerified: true,
    };
    let user: UserRow;
    try {
      if (guest) {
        const [upgraded] = await this.db.update(users).set(values).where(eq(users.id, guest.id)).returning();
        user = upgraded;
      } else {
        const [inserted] = await this.db
          .insert(users)
          .values({ id: randomUUID(), ...values })
          .returning();
        user = inserted;
      }
    } catch (error) {
      throw this.conflict(error);
    }
    await this.usernames.add(input.username);
    const mergedTrips = guest ? await this.merger.membershipCount(user.id) : 0;
    return { user, mergedTrips };
  }

  async markEmailVerified(user: UserRow): Promise<UserRow> {
    if (user.emailVerified) return user;
    const [updated] = await this.db.update(users).set({ emailVerified: true }).where(eq(users.id, user.id)).returning();
    return updated ?? user;
  }

  private conflict(error: unknown): unknown {
    const constraint = violatedConstraint(error);
    if (constraint === null) return error;
    if (constraint.includes('email')) return new ConflictError(EMAIL_TAKEN, { email: EMAIL_TAKEN });
    if (constraint.includes('google')) return new ConflictError('That Google account is already linked to another TripSplit account');
    return new ConflictError(USERNAME_RACED, { username: USERNAME_RACED });
  }
}
