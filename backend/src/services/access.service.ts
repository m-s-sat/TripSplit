import { and, eq } from 'drizzle-orm';
import { ForbiddenError, NotFoundError, TripLockedError, UnauthorizedError } from '../core/errors';
import type { Db } from '../db/client';
import { members, trips, users, type MemberRow, type TripRow, type UserRow } from '../db/schema';

export interface Membership {
  trip: TripRow;
  member: MemberRow;
}

export const EXITED_TRIP = 'You exited this trip. Ask someone on it to invite you again to come back.';

export class AccessService {
  constructor(private readonly db: Db) {}

  async user(userId: string): Promise<UserRow> {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId));
    if (!user) throw new UnauthorizedError('Your session has expired. Please sign in again.');
    return user;
  }

  async membership(tripId: string, userId: string): Promise<Membership> {
    const rows = await this.db
      .select({ trip: trips, member: members })
      .from(members)
      .innerJoin(trips, eq(trips.id, members.tripId))
      .where(and(eq(members.tripId, tripId), eq(members.userId, userId)));
    const row = rows[0];
    if (row && row.member.exitedAt === null) return row;
    if (row) throw new ForbiddenError(EXITED_TRIP);
    const [trip] = await this.db.select({ id: trips.id }).from(trips).where(eq(trips.id, tripId));
    if (!trip) throw new NotFoundError('This trip does not exist or was deleted');
    throw new ForbiddenError('You are not part of this trip. Ask for the invite link to join.');
  }

  async editableMembership(tripId: string, userId: string): Promise<Membership> {
    const membership = await this.membership(tripId, userId);
    this.assertOpen(membership.trip);
    return membership;
  }

  async adminMembership(tripId: string, userId: string): Promise<Membership> {
    const membership = await this.membership(tripId, userId);
    this.assertAdmin(membership.member);
    return membership;
  }

  async tripMember(tripId: string, memberId: string, db: Db = this.db): Promise<MemberRow> {
    const [member] = await db
      .select()
      .from(members)
      .where(and(eq(members.tripId, tripId), eq(members.id, memberId)));
    if (!member) throw new NotFoundError('That person is not part of this trip');
    return member;
  }

  assertOpen(trip: TripRow): void {
    if (trip.status === 'CLOSED') throw new TripLockedError();
  }

  assertAdmin(member: MemberRow): void {
    if (member.role !== 'ADMIN') throw new ForbiddenError('Only trip admins can do that');
  }
}
