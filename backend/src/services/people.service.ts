import { and, eq, inArray, isNull } from 'drizzle-orm';
import { looksLikeEmail, normaliseEmail, normaliseUsername, type PublicUserDto, type UserSearchDto } from '@tripsplit/shared';
import type { Db } from '../db/client';
import { members, users, type UserRow } from '../db/schema';
import type { AccessService } from './access.service';
import type { InvitationService } from './invitation.service';
import type { UsernameIndex } from './username-index.service';

const SEARCH_LIMIT = 8;

export class PeopleService {
  constructor(
    private readonly db: Db,
    private readonly access: AccessService,
    private readonly usernames: UsernameIndex,
    private readonly invitations: InvitationService,
  ) {}

  async search(viewerId: string, query: string, tripId: string | undefined): Promise<UserSearchDto> {
    if (tripId) await this.access.membership(tripId, viewerId);
    const inTrip = tripId ? await this.memberUserIds(tripId) : new Set<string>();

    if (looksLikeEmail(query)) {
      const found = await this.db
        .select()
        .from(users)
        .where(and(eq(users.email, normaliseEmail(query)), eq(users.isDemo, false)));
      return { query, kind: 'EMAIL', users: await this.withInvites(tripId, this.publicUsers(found, viewerId, inTrip)) };
    }

    const names = this.usernames.search(normaliseUsername(query), SEARCH_LIMIT + 1);
    if (names.length === 0) return { query, kind: 'USERNAME', users: [] };
    const rows = await this.db
      .select()
      .from(users)
      .where(and(inArray(users.username, names), eq(users.isDemo, false)));
    const order = new Map(names.map((name, index) => [name, index]));
    rows.sort((a, b) => (order.get(a.username ?? '') ?? 0) - (order.get(b.username ?? '') ?? 0));
    return {
      query,
      kind: 'USERNAME',
      users: await this.withInvites(tripId, this.publicUsers(rows, viewerId, inTrip).slice(0, SEARCH_LIMIT)),
    };
  }

  private async withInvites(tripId: string | undefined, found: PublicUserDto[]): Promise<PublicUserDto[]> {
    if (!tripId) return found;
    const pending = await this.invitations.pendingFor(
      tripId,
      found.filter((user) => !user.inTrip).map((user) => user.id),
    );
    return found.map((user) => ({ ...user, invitationId: pending.get(user.id) ?? null }));
  }

  private publicUsers(rows: UserRow[], viewerId: string, inTrip: Set<string>): PublicUserDto[] {
    const found: PublicUserDto[] = [];
    for (const row of rows) {
      if (row.id === viewerId || row.username === null) continue;
      found.push({ id: row.id, username: row.username, name: row.name, inTrip: inTrip.has(row.id), invitationId: null });
    }
    return found;
  }

  private async memberUserIds(tripId: string): Promise<Set<string>> {
    const rows = await this.db
      .select({ userId: members.userId })
      .from(members)
      .where(and(eq(members.tripId, tripId), isNull(members.exitedAt)));
    return new Set(rows.map((row) => row.userId).filter((id): id is string => id !== null));
  }
}
