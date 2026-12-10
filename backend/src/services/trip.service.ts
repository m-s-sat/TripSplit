import { randomUUID } from 'node:crypto';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import {
  MEMBER_COLORS,
  formatMoney,
  keyBetween,
  localDateOf,
  retentionDate,
  startOfLocalDay,
  type CreateTripInput,
  type TripDeleteResultDto,
  type TripHistoryDto,
  type TripReport,
  type TripSnapshot,
  type TripSummaryDto,
  type UpdateTripInput,
} from '@tripsplit/shared';
import { BadRequestError, ConflictError } from '../core/errors';
import type { Db } from '../db/client';
import { memberPeriods, members, stops, trips, type MemberRow, type StopRow, type TripRow, type UserRow } from '../db/schema';
import { iso } from '../mappers/dto';
import { JoinCode } from '../utils/join-code';
import type { AccessService } from './access.service';
import type { ActivityService } from './activity.service';
import type { ExitedMembersGuard } from './exit-guard';
import type { MemberService } from './member.service';
import type { NotificationService } from './notification.service';
import type { SnapshotService, TripBalances } from './snapshot.service';
import type { AccountNotice, TripChange } from './types';

export interface NewTrip extends CreateTripInput {
  isDemo?: boolean;
}

export interface CreatedTrip {
  trip: TripRow;
  member: MemberRow;
  origin: StopRow;
  destination: StopRow;
}

export interface TripRemoval {
  result: TripDeleteResultDto;
  notices: AccountNotice[];
  change: TripChange | null;
  exitedUserId: string | null;
}

interface ExitProblem {
  message: string;
  balance: boolean;
}

export const UNSETTLED_TRIP = 'Everyone has to settle up before this trip can be deleted';
export const LAST_ADMIN = 'A trip needs at least one admin. Make someone else an admin first.';
export const LAST_ACCOUNT = 'You are the only person on this trip with an account. Delete the trip instead once everyone is settled.';

function settledAll(balances: TripBalances): boolean {
  return Object.values(balances.ledger.members).every((entry) => entry.net === 0);
}

export function ownBalanceBlock(net: number, currency: string): string | null {
  if (net === 0) return null;
  const amount = formatMoney(Math.abs(net), currency);
  return net < 0
    ? `You still owe ${amount}. Settle up before exiting this trip.`
    : `You are still owed ${amount}. Settle up before exiting this trip.`;
}

function exitProblem(member: MemberRow, balances: TripBalances, currency: string): ExitProblem | null {
  const own = ownBalanceBlock(balances.ledger.members[member.id]?.net ?? 0, currency);
  if (own) return { message: own, balance: true };
  if (member.role !== 'ADMIN') return null;
  const others = balances.data.members.filter((entry) => entry.member.id !== member.id && entry.member.exitedAt === null);
  if (others.some((entry) => entry.member.role === 'ADMIN')) return null;
  return { message: others.some((entry) => entry.member.userId !== null) ? LAST_ADMIN : LAST_ACCOUNT, balance: false };
}

export class TripService {
  constructor(
    private readonly db: Db,
    private readonly access: AccessService,
    private readonly activity: ActivityService,
    private readonly members: MemberService,
    private readonly snapshots: SnapshotService,
    private readonly notifications: NotificationService,
    private readonly guard: ExitedMembersGuard,
  ) {}

  async listForUser(userId: string): Promise<TripSummaryDto[]> {
    const rows = await this.db
      .select({ tripId: members.tripId, memberId: members.id })
      .from(members)
      .innerJoin(trips, eq(trips.id, members.tripId))
      .where(and(eq(members.userId, userId), isNull(members.exitedAt)))
      .orderBy(desc(trips.updatedAt));
    const summaries: TripSummaryDto[] = [];
    for (const row of rows) summaries.push(await this.snapshots.summary(row.tripId, row.memberId));
    return summaries;
  }

  async history(userId: string, now: number = Date.now()): Promise<TripHistoryDto[]> {
    const rows = await this.db
      .select({ trip: trips, member: members })
      .from(members)
      .innerJoin(trips, eq(trips.id, members.tripId))
      .where(and(eq(members.userId, userId), isNull(members.exitedAt)));
    const entries: Array<{ dto: TripHistoryDto; upcoming: boolean; updatedAt: number }> = [];
    for (const { trip, member } of rows) {
      const balances = await this.snapshots.balances(trip.id);
      const summary = this.snapshots.summaryOf(balances, member.id);
      const settled = settledAll(balances);
      const admin = member.role === 'ADMIN';
      const blocked = admin ? (settled ? null : UNSETTLED_TRIP) : (exitProblem(member, balances, trip.currency)?.message ?? null);
      entries.push({
        dto: {
          ...summary,
          role: member.role,
          joinedAt: iso(member.joinedAt),
          settled,
          deleteMode: admin ? 'DELETE' : 'EXIT',
          canDelete: blocked === null,
          deleteBlockedReason: blocked,
          deletesOn: retentionDate(trip.endDate),
        },
        upcoming: trip.endDate >= localDateOf(now, trip.timezone),
        updatedAt: trip.updatedAt.getTime(),
      });
    }
    entries.sort(
      (a, b) =>
        Number(b.upcoming) - Number(a.upcoming) ||
        (a.dto.startDate < b.dto.startDate ? 1 : a.dto.startDate > b.dto.startDate ? -1 : 0) ||
        b.updatedAt - a.updatedAt,
    );
    return entries.map((entry) => entry.dto);
  }

  async remove(tripId: string, userId: string): Promise<TripRemoval> {
    const { trip, member } = await this.access.membership(tripId, userId);
    if (member.role !== 'ADMIN') return this.exitAs(trip, member);
    const balances = await this.snapshots.balances(trip.id);
    if (!settledAll(balances)) throw new ConflictError(UNSETTLED_TRIP);
    const userIds = [
      ...new Set(
        balances.data.members
          .filter((entry) => entry.member.exitedAt === null)
          .map((entry) => entry.member.userId)
          .filter((id): id is string => id !== null),
      ),
    ];
    await this.db.delete(trips).where(eq(trips.id, trip.id));
    await this.notifications.tripEvent(
      trip,
      userIds.filter((id) => id !== userId),
      { type: 'TRIP_DELETED', actorName: member.displayName },
      { detached: true },
    );
    return {
      result: { tripId: trip.id, mode: 'DELETED' },
      notices: userIds.map((id) => ({
        userId: id,
        event: { tripId: trip.id, tripName: trip.name, change: 'DELETED', byName: member.displayName },
      })),
      change: null,
      exitedUserId: null,
    };
  }

  async exit(tripId: string, userId: string): Promise<TripRemoval> {
    const { trip, member } = await this.access.membership(tripId, userId);
    return this.exitAs(trip, member);
  }

  private async exitAs(trip: TripRow, member: MemberRow): Promise<TripRemoval> {
    const problem = exitProblem(member, await this.snapshots.balances(trip.id), trip.currency);
    if (problem) throw problem.balance ? new ConflictError(problem.message) : new BadRequestError(problem.message);
    await this.db.transaction(async (tx) => {
      await tx
        .update(members)
        .set({ exitedAt: new Date(), version: sql`${members.version} + 1` })
        .where(eq(members.id, member.id));
      await this.activity.log(
        { tripId: trip.id, actorMemberId: member.id, type: 'MEMBER_EXITED', message: `${member.displayName} exited the trip` },
        tx,
      );
    });
    const admins = await this.notifications.audience(trip.id, { exclude: [member.userId], adminsOnly: true });
    await this.notifications.tripEvent(trip, admins, { type: 'MEMBER_EXITED', actorName: member.displayName });
    return {
      result: { tripId: trip.id, mode: 'EXITED' },
      notices: member.userId
        ? [{ userId: member.userId, event: { tripId: trip.id, tripName: trip.name, change: 'EXITED', byName: null } }]
        : [],
      change: { tripId: trip.id, actorMemberId: member.id, type: 'MEMBER_EXITED' },
      exitedUserId: member.userId,
    };
  }

  async create(userId: string, input: CreateTripInput): Promise<TripChange> {
    const user = await this.access.user(userId);
    const created = await this.createRecords(user, input);
    await this.activity.log({
      tripId: created.trip.id,
      actorMemberId: created.member.id,
      type: 'TRIP_CREATED',
      message: `${created.member.displayName} created the trip`,
    });
    return { tripId: created.trip.id, actorMemberId: created.member.id, type: 'TRIP_CREATED' };
  }

  async createRecords(user: UserRow, input: NewTrip): Promise<CreatedTrip> {
    const joinCode = await this.uniqueJoinCode();
    return this.db.transaction(async (tx) => {
      const tripId = randomUUID();
      const [trip] = await tx
        .insert(trips)
        .values({
          id: tripId,
          name: input.name,
          originLabel: input.originLabel,
          destinationLabel: input.destinationLabel,
          startDate: input.startDate,
          endDate: input.endDate,
          currency: input.currency,
          timezone: input.timezone,
          joinCode,
          isDemo: input.isDemo ?? false,
          createdByUserId: user.id,
        })
        .returning();
      const member = await this.members.insert(
        trip,
        {
          userId: user.id,
          displayName: user.name,
          role: 'ADMIN',
          activeFrom: startOfLocalDay(input.startDate, input.timezone),
          color: MEMBER_COLORS[0],
        },
        tx,
      );
      const originKey = keyBetween(null, null);
      const [origin] = await tx
        .insert(stops)
        .values({ id: randomUUID(), tripId, name: input.originLabel, orderKey: originKey, pinned: 'ORIGIN' })
        .returning();
      const [destination] = await tx
        .insert(stops)
        .values({ id: randomUUID(), tripId, name: input.destinationLabel, orderKey: keyBetween(originKey, null), pinned: 'DESTINATION' })
        .returning();
      return { trip, member, origin, destination };
    });
  }

  async snapshotFor(tripId: string, userId: string): Promise<TripSnapshot> {
    const { member } = await this.access.membership(tripId, userId);
    return this.snapshots.snapshot(tripId, member.id);
  }

  async reportFor(tripId: string, userId: string): Promise<TripReport> {
    await this.access.membership(tripId, userId);
    return this.snapshots.report(tripId);
  }

  async update(tripId: string, userId: string, input: UpdateTripInput): Promise<TripChange> {
    const { trip, member } = await this.access.adminMembership(tripId, userId);
    this.access.assertOpen(trip);
    await this.guard.run(this.db, trip.id, 'MEMBERS', async (tx) => {
      const [updated] = await tx
        .update(trips)
        .set({
          name: input.name,
          originLabel: input.originLabel,
          destinationLabel: input.destinationLabel,
          startDate: input.startDate,
          endDate: input.endDate,
          timezone: input.timezone,
          updatedAt: new Date(),
          version: sql`${trips.version} + 1`,
        })
        .where(and(eq(trips.id, trip.id), eq(trips.version, input.version)))
        .returning();
      if (!updated) throw new ConflictError('Someone else updated the trip details. We loaded the latest version.');
      const oldStart = startOfLocalDay(trip.startDate, trip.timezone);
      const newStart = startOfLocalDay(input.startDate, input.timezone);
      if (oldStart !== newStart) {
        const moved = await tx
          .update(memberPeriods)
          .set({ activeFrom: new Date(newStart) })
          .where(and(eq(memberPeriods.tripId, trip.id), eq(memberPeriods.activeFrom, new Date(oldStart))))
          .returning({ memberId: memberPeriods.memberId });
        if (moved.length > 0) {
          await tx
            .update(members)
            .set({ version: sql`${members.version} + 1` })
            .where(
              inArray(
                members.id,
                moved.map((row) => row.memberId),
              ),
            );
        }
      }
      await tx
        .update(stops)
        .set({ name: input.originLabel, updatedAt: new Date() })
        .where(and(eq(stops.tripId, trip.id), eq(stops.pinned, 'ORIGIN')));
      await tx
        .update(stops)
        .set({ name: input.destinationLabel, updatedAt: new Date() })
        .where(and(eq(stops.tripId, trip.id), eq(stops.pinned, 'DESTINATION')));
      await this.activity.log(
        { tripId: trip.id, actorMemberId: member.id, type: 'TRIP_UPDATED', message: `${member.displayName} updated the trip details` },
        tx,
      );
    });
    return { tripId: trip.id, actorMemberId: member.id, type: 'TRIP_UPDATED' };
  }

  async close(tripId: string, userId: string): Promise<TripChange> {
    const { trip, member } = await this.access.adminMembership(tripId, userId);
    if (trip.status !== 'CLOSED') {
      await this.db.transaction(async (tx) => {
        await tx
          .update(trips)
          .set({ status: 'CLOSED', closedAt: new Date(), version: sql`${trips.version} + 1` })
          .where(eq(trips.id, trip.id));
        await this.activity.log(
          {
            tripId: trip.id,
            actorMemberId: member.id,
            type: 'TRIP_CLOSED',
            message: `${member.displayName} closed the trip and locked the balances`,
          },
          tx,
        );
      });
      await this.announce(trip, member, 'TRIP_CLOSED');
    }
    return { tripId: trip.id, actorMemberId: member.id, type: 'TRIP_CLOSED' };
  }

  async reopen(tripId: string, userId: string): Promise<TripChange> {
    const { trip, member } = await this.access.adminMembership(tripId, userId);
    if (trip.status !== 'OPEN') {
      await this.db.transaction(async (tx) => {
        await tx
          .update(trips)
          .set({ status: 'OPEN', closedAt: null, version: sql`${trips.version} + 1` })
          .where(eq(trips.id, trip.id));
        await this.activity.log(
          { tripId: trip.id, actorMemberId: member.id, type: 'TRIP_REOPENED', message: `${member.displayName} reopened the trip` },
          tx,
        );
      });
      await this.announce(trip, member, 'TRIP_REOPENED');
    }
    return { tripId: trip.id, actorMemberId: member.id, type: 'TRIP_REOPENED' };
  }

  private async announce(trip: TripRow, actor: MemberRow, type: 'TRIP_CLOSED' | 'TRIP_REOPENED'): Promise<void> {
    const recipients = await this.notifications.audience(trip.id, { exclude: [actor.userId] });
    await this.notifications.tripEvent(trip, recipients, { type, actorName: actor.displayName });
  }

  private async uniqueJoinCode(): Promise<string> {
    for (let attempt = 0; attempt < 8; attempt++) {
      const code = JoinCode.generate();
      const [taken] = await this.db.select({ id: trips.id }).from(trips).where(eq(trips.joinCode, code));
      if (!taken) return code;
    }
    throw new Error('Could not allocate a join code');
  }
}
