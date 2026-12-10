import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import type { TokenService } from '../core/tokens';
import type { Db } from '../db/client';
import { members, trips, users, type UserRow } from '../db/schema';

export class GuestMergeService {
  constructor(
    private readonly db: Db,
    private readonly tokens: TokenService,
  ) {}

  async guestFrom(guestToken: string | undefined, accountId: string | null = null): Promise<UserRow | null> {
    if (!guestToken) return null;
    const check = this.tokens.verify(guestToken);
    if (check.kind !== 'legacy' || check.userId === accountId) return null;
    const [guest] = await this.db.select().from(users).where(eq(users.id, check.userId));
    if (!guest || guest.isDemo || guest.username !== null || guest.email !== null || guest.googleId !== null) return null;
    return guest;
  }

  async membershipCount(userId: string, db: Db = this.db): Promise<number> {
    const rows = await db
      .select({ id: members.id })
      .from(members)
      .where(and(eq(members.userId, userId), isNull(members.hiddenAt)));
    return rows.length;
  }

  async merge(accountId: string, guestToken: string | undefined): Promise<number> {
    const guest = await this.guestFrom(guestToken, accountId);
    if (!guest) return 0;
    return this.db.transaction(async (tx) => {
      const [account] = await tx.select().from(users).where(eq(users.id, accountId));
      if (!account) return 0;
      const owned = await tx.select({ tripId: members.tripId }).from(members).where(eq(members.userId, accountId));
      const ownedTrips = new Set(owned.map((row) => row.tripId));
      const guestMembers = await tx.select().from(members).where(eq(members.userId, guest.id));
      const movable = guestMembers.filter((member) => !ownedTrips.has(member.tripId));
      if (movable.length > 0) {
        await tx
          .update(members)
          .set({ userId: accountId, version: sql`${members.version} + 1` })
          .where(
            inArray(
              members.id,
              movable.map((member) => member.id),
            ),
          );
      }
      await tx.update(trips).set({ createdByUserId: accountId }).where(eq(trips.createdByUserId, guest.id));
      if (!account.upiId && guest.upiId) {
        await tx.update(users).set({ upiId: guest.upiId }).where(eq(users.id, accountId));
        await tx
          .update(members)
          .set({ version: sql`${members.version} + 1` })
          .where(eq(members.userId, accountId));
      }
      await tx.delete(users).where(eq(users.id, guest.id));
      return movable.filter((member) => member.hiddenAt === null).length;
    });
  }
}
