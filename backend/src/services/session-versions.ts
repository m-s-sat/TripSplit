import { eq } from 'drizzle-orm';
import type { Db } from '../db/client';
import { users } from '../db/schema';
import type { Clock } from '../infra/clock';
import type { KeyValueStore } from '../infra/store/key-value-store';

export type VersionState = 'CURRENT' | 'REPLACED' | 'ENDED';

const CACHE_SECONDS = 3600;

export class SessionVersions {
  constructor(
    private readonly db: Db,
    private readonly store: KeyValueStore,
    private readonly clock: Clock,
  ) {}

  static key(userId: string): string {
    return `auth:ver:${userId}`;
  }

  async remember(userId: string, version: number): Promise<void> {
    await this.store.set(SessionVersions.key(userId), String(version), { ttlSeconds: CACHE_SECONDS });
  }

  async state(userId: string, version: number): Promise<VersionState> {
    const cached = await this.store.get(SessionVersions.key(userId));
    if (cached !== null && Number(cached) === version) return 'CURRENT';
    const [row] = await this.db
      .select({ version: users.tokenVersion, refreshHash: users.refreshHash, refreshExpiresAt: users.refreshExpiresAt })
      .from(users)
      .where(eq(users.id, userId));
    if (!row) return 'ENDED';
    await this.store.set(SessionVersions.key(userId), String(row.version), { ttlSeconds: CACHE_SECONDS, onlyIfAbsent: cached === null });
    if (row.version === version) return 'CURRENT';
    const active = row.refreshHash !== null && row.refreshExpiresAt !== null && row.refreshExpiresAt.getTime() > this.clock();
    return active ? 'REPLACED' : 'ENDED';
  }

  async isCurrent(userId: string, version: number): Promise<boolean> {
    return (await this.state(userId, version)) === 'CURRENT';
  }
}
