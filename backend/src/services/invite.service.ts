import { and, eq, sql } from 'drizzle-orm';
import type { JoinPreviewDto, JoinResultDto, JoinTripInput } from '@tripsplit/shared';
import { ConflictError, NotFoundError, TripLockedError } from '../core/errors';
import type { Db } from '../db/client';
import { isUniqueViolation } from '../db/errors';
import { members, trips, type TripRow } from '../db/schema';
import { JoinCode } from '../utils/join-code';
import { dayPhrase } from '../utils/phrases';
import type { AccessService } from './access.service';
import type { ActivityService } from './activity.service';
import type { MemberService } from './member.service';
import type { TripChange } from './types';

export interface JoinOutcome {
  result: JoinResultDto;
  change: TripChange | null;
}

export class InviteService {
  constructor(
    private readonly db: Db,
    private readonly access: AccessService,
    private readonly activity: ActivityService,
    private readonly members: MemberService,
  ) {}

  async preview(code: string, viewerId: string | null): Promise<JoinPreviewDto> {
    const trip = await this.tripByCode(code);
    const rows = await this.db.select().from(members).where(eq(members.tripId, trip.id)).orderBy(members.joinedAt);
    return {
      trip: {
        id: trip.id,
        name: trip.name,
        originLabel: trip.originLabel,
        destinationLabel: trip.destinationLabel,
        startDate: trip.startDate,
        endDate: trip.endDate,
        timezone: trip.timezone,
        currency: trip.currency,
        status: trip.status,
      },
      members: rows.map((m) => ({ id: m.id, displayName: m.displayName, color: m.color, claimable: m.userId === null })),
      memberId: viewerId ? (rows.find((m) => m.userId === viewerId)?.id ?? null) : null,
    };
  }

  async join(code: string, userId: string, input: JoinTripInput): Promise<JoinOutcome> {
    const user = await this.access.user(userId);
    const trip = await this.tripByCode(code);
    const existing = await this.memberOf(trip.id, userId);
    if (existing) return { result: { tripId: trip.id, memberId: existing }, change: null };
    if (trip.status === 'CLOSED') throw new TripLockedError();

    if (input.claimMemberId) {
      const [claimed] = await this.db
        .update(members)
        .set({ userId, version: sql`${members.version} + 1` })
        .where(and(eq(members.id, input.claimMemberId), eq(members.tripId, trip.id), sql`${members.userId} is null`))
        .returning();
      if (!claimed) throw new ConflictError('Someone already claimed that name. Pick another or join as yourself.');
      return this.joined(trip, claimed.id, `${claimed.displayName} joined and linked their account`);
    }

    try {
      const member = await this.db.transaction((tx) =>
        this.members.insert(trip, { userId, displayName: input.name ?? user.name, role: 'MEMBER', activeFrom: input.activeFrom }, tx),
      );
      return this.joined(trip, member.id, `${member.displayName} joined from ${dayPhrase(input.activeFrom, trip)}`);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.memberOf(trip.id, userId);
      if (!raced) throw error;
      return { result: { tripId: trip.id, memberId: raced }, change: null };
    }
  }

  private async joined(trip: TripRow, memberId: string, message: string): Promise<JoinOutcome> {
    await this.activity.log({ tripId: trip.id, actorMemberId: memberId, type: 'MEMBER_JOINED', message });
    return { result: { tripId: trip.id, memberId }, change: { tripId: trip.id, actorMemberId: memberId, type: 'MEMBER_JOINED' } };
  }

  private async tripByCode(code: string): Promise<TripRow> {
    const [trip] = await this.db
      .select()
      .from(trips)
      .where(eq(trips.joinCode, JoinCode.normalise(code)));
    if (!trip) throw new NotFoundError('That invite code does not match any trip');
    return trip;
  }

  private async memberOf(tripId: string, userId: string): Promise<string | null> {
    const [row] = await this.db
      .select({ id: members.id })
      .from(members)
      .where(and(eq(members.tripId, tripId), eq(members.userId, userId)));
    return row?.id ?? null;
  }
}
