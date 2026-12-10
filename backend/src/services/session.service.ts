import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { REFRESH_TOKEN_TTL_DAYS, type SessionDto, type SessionRevokeReason } from '@tripsplit/shared';
import { SessionRevokedError, UnauthorizedError } from '../core/errors';
import type { TokenService } from '../core/tokens';
import type { Db } from '../db/client';
import { users, type UserRow } from '../db/schema';
import type { Clock } from '../infra/clock';
import { toAccountDto } from '../mappers/dto';
import type { SessionVersions } from './session-versions';

export interface SessionRevoker {
  revokeUser(userId: string, keepVersion: number | null, reason: SessionRevokeReason): Promise<void>;
}

export interface StartedSession {
  session: SessionDto;
  refreshToken: string;
}

export interface RefreshedSession {
  session: SessionDto;
  refreshToken: string | null;
}

const REFRESH_TTL_MS = REFRESH_TOKEN_TTL_DAYS * 24 * 3600 * 1000;
const GRACE_MS = 30_000;

interface ParsedRefresh {
  userId: string;
  hash: string;
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('base64url');
}

function sameHash(a: string | null, b: string): boolean {
  if (a === null) return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function parseRefresh(token: string): ParsedRefresh | null {
  const dot = token.indexOf('.');
  if (dot <= 0 || dot === token.length - 1) return null;
  const userId = token.slice(0, dot);
  const secret = token.slice(dot + 1);
  if (userId.length > 64 || secret.length < 20 || secret.length > 128) return null;
  return { userId, hash: sha256(secret) };
}

export class SessionService {
  constructor(
    private readonly db: Db,
    private readonly tokens: TokenService,
    private readonly versions: SessionVersions,
    private readonly revoker: SessionRevoker,
    private readonly clock: Clock,
  ) {}

  async start(user: UserRow, reason: SessionRevokeReason, mergedTrips = 0): Promise<StartedSession> {
    const secret = randomBytes(32).toString('base64url');
    const now = this.clock();
    const [updated] = await this.db
      .update(users)
      .set({
        tokenVersion: sql`${users.tokenVersion} + 1`,
        refreshHash: sha256(secret),
        refreshPrevHash: null,
        refreshRotatedAt: new Date(now),
        refreshExpiresAt: new Date(now + REFRESH_TTL_MS),
      })
      .where(eq(users.id, user.id))
      .returning();
    if (!updated) throw new UnauthorizedError('That account no longer exists');
    await this.versions.remember(updated.id, updated.tokenVersion);
    await this.revoker.revokeUser(updated.id, updated.tokenVersion, reason);
    return { session: this.session(updated, mergedTrips), refreshToken: `${updated.id}.${secret}` };
  }

  async refresh(token: string): Promise<RefreshedSession> {
    const parsed = parseRefresh(token);
    if (!parsed) throw new UnauthorizedError();
    const user = await this.load(parsed.userId);
    if (!user) throw new UnauthorizedError();
    const now = this.clock();
    if (!this.active(user, now)) throw new UnauthorizedError();

    if (sameHash(user.refreshHash, parsed.hash)) {
      const secret = randomBytes(32).toString('base64url');
      const [rotated] = await this.db
        .update(users)
        .set({
          refreshHash: sha256(secret),
          refreshPrevHash: user.refreshHash,
          refreshRotatedAt: new Date(now),
          refreshExpiresAt: new Date(now + REFRESH_TTL_MS),
        })
        .where(and(eq(users.id, user.id), eq(users.tokenVersion, user.tokenVersion), eq(users.refreshHash, parsed.hash)))
        .returning();
      if (rotated) return { session: this.session(rotated), refreshToken: `${rotated.id}.${secret}` };
      const latest = await this.load(user.id);
      if (latest && this.withinGrace(latest, parsed.hash, now)) return { session: this.session(latest), refreshToken: null };
      throw this.rejection(latest, now);
    }

    if (this.withinGrace(user, parsed.hash, now)) return { session: this.session(user), refreshToken: null };
    throw this.rejection(user, now);
  }

  async ownerOf(token: string): Promise<string | null> {
    const parsed = parseRefresh(token);
    if (!parsed) return null;
    const user = await this.load(parsed.userId);
    if (!user) return null;
    const now = this.clock();
    if (!this.active(user, now)) return null;
    return sameHash(user.refreshHash, parsed.hash) || this.withinGrace(user, parsed.hash, now) ? user.id : null;
  }

  async end(userId: string): Promise<void> {
    const [updated] = await this.db
      .update(users)
      .set({
        tokenVersion: sql`${users.tokenVersion} + 1`,
        refreshHash: null,
        refreshPrevHash: null,
        refreshRotatedAt: null,
        refreshExpiresAt: null,
      })
      .where(eq(users.id, userId))
      .returning({ tokenVersion: users.tokenVersion });
    if (!updated) return;
    await this.versions.remember(userId, updated.tokenVersion);
    await this.revoker.revokeUser(userId, null, 'SIGNED_OUT');
  }

  isCurrent(userId: string, version: number): Promise<boolean> {
    return this.versions.isCurrent(userId, version);
  }

  private session(user: UserRow, mergedTrips = 0): SessionDto {
    const access = this.tokens.signAccess(user.id, user.tokenVersion);
    return { accessToken: access.token, expiresAt: access.expiresAt, user: toAccountDto(user), mergedTrips };
  }

  private async load(userId: string): Promise<UserRow | null> {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId));
    return user ?? null;
  }

  private active(user: UserRow, now: number): boolean {
    return user.refreshHash !== null && user.refreshExpiresAt !== null && user.refreshExpiresAt.getTime() > now;
  }

  private withinGrace(user: UserRow, hash: string, now: number): boolean {
    if (!sameHash(user.refreshPrevHash, hash) || !user.refreshRotatedAt) return false;
    return now - user.refreshRotatedAt.getTime() <= GRACE_MS && this.active(user, now);
  }

  private rejection(user: UserRow | null, now: number): Error {
    return user && this.active(user, now) ? new SessionRevokedError() : new UnauthorizedError();
  }
}
