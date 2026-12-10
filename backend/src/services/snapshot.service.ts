import { and, asc, desc, eq, gt, isNull } from 'drizzle-orm';
import {
  buildReport,
  computeLedger,
  sortStops,
  tripWindow,
  type ExpenseDto,
  type Ledger,
  type PendingInvitationDto,
  type ReportExpense,
  type ReportInput,
  type TripReport,
  type TripSnapshot,
  type TripSummaryDto,
} from '@tripsplit/shared';
import { ForbiddenError, NotFoundError } from '../core/errors';
import type { Db } from '../db/client';
import {
  activity,
  expenseParticipants,
  expenses,
  legs,
  memberPeriods,
  members,
  stops,
  transfers,
  tripInvitations,
  trips,
  users,
  type ExpenseRow,
  type LegRow,
  type MemberRow,
  type ParticipantRow,
  type PeriodRow,
  type StopRow,
  type TransferRow,
  type TripRow,
} from '../db/schema';
import { iso, toActivityDto, toExpenseCore, toLegDto, toMemberDto, toStopDto, toTransferDto, toTripDto } from '../mappers/dto';

export interface TripData {
  trip: TripRow;
  members: Array<{ member: MemberRow; upiId: string | null }>;
  periods: PeriodRow[];
  stops: StopRow[];
  legs: LegRow[];
  expenses: ExpenseRow[];
  participants: ParticipantRow[];
  transfers: TransferRow[];
}

export interface TripBalances {
  data: TripData;
  ledger: Ledger;
}

export class SnapshotService {
  constructor(private readonly db: Db) {}

  async load(tripId: string, db: Db = this.db): Promise<TripData> {
    const [trip] = await db.select().from(trips).where(eq(trips.id, tripId));
    if (!trip) throw new NotFoundError('This trip does not exist or was deleted');
    const [memberRows, periodRows, stopRows, legRows, expenseRows, participantRows, transferRows] = await Promise.all([
      db
        .select({ member: members, upiId: users.upiId })
        .from(members)
        .leftJoin(users, eq(users.id, members.userId))
        .where(eq(members.tripId, tripId)),
      db.select().from(memberPeriods).where(eq(memberPeriods.tripId, tripId)),
      db
        .select()
        .from(stops)
        .where(and(eq(stops.tripId, tripId), isNull(stops.deletedAt))),
      db.select().from(legs).where(eq(legs.tripId, tripId)),
      db
        .select()
        .from(expenses)
        .where(and(eq(expenses.tripId, tripId), isNull(expenses.deletedAt))),
      db
        .select({ participant: expenseParticipants })
        .from(expenseParticipants)
        .innerJoin(expenses, eq(expenses.id, expenseParticipants.expenseId))
        .where(and(eq(expenses.tripId, tripId), isNull(expenses.deletedAt))),
      db
        .select()
        .from(transfers)
        .where(and(eq(transfers.tripId, tripId), isNull(transfers.deletedAt))),
    ]);
    return {
      trip,
      members: memberRows
        .map((row) => ({ member: row.member, upiId: row.upiId }))
        .sort((a, b) => a.member.joinedAt.getTime() - b.member.joinedAt.getTime() || (a.member.id < b.member.id ? -1 : 1)),
      periods: periodRows,
      stops: sortStops(stopRows),
      legs: legRows,
      expenses: expenseRows,
      participants: participantRows.map((row) => row.participant),
      transfers: transferRows,
    };
  }

  reportInput(data: TripData): ReportInput {
    const byExpense = new Map<string, ParticipantRow[]>();
    for (const row of data.participants) {
      const list = byExpense.get(row.expenseId) ?? [];
      list.push(row);
      byExpense.set(row.expenseId, list);
    }
    const reportExpenses: ReportExpense[] = data.expenses.map((row) => ({
      ...toExpenseCore(row, byExpense.get(row.id) ?? []),
      category: row.category,
    }));
    return {
      memberIds: data.members.map((m) => m.member.id),
      periods: data.periods.map((p) => ({
        memberId: p.memberId,
        activeFrom: iso(p.activeFrom),
        activeUntil: p.activeUntil ? iso(p.activeUntil) : null,
      })),
      expenses: reportExpenses,
      transfers: data.transfers.map((t) => ({
        id: t.id,
        fromMemberId: t.fromMemberId,
        toMemberId: t.toMemberId,
        amountMinor: t.amountMinor,
        paidAt: iso(t.paidAt),
      })),
      startDate: data.trip.startDate,
      endDate: data.trip.endDate,
      timezone: data.trip.timezone,
      window: tripWindow(data.trip.startDate, data.trip.endDate, data.trip.timezone),
    };
  }

  async pendingInvitations(tripId: string, viewer: MemberRow, now: number = Date.now()): Promise<PendingInvitationDto[]> {
    const rows = await this.db
      .select({ invitation: tripInvitations, name: users.name, username: users.username })
      .from(tripInvitations)
      .innerJoin(users, eq(users.id, tripInvitations.inviteeUserId))
      .where(and(eq(tripInvitations.tripId, tripId), eq(tripInvitations.status, 'PENDING'), gt(tripInvitations.expiresAt, new Date(now))))
      .orderBy(asc(tripInvitations.createdAt));
    return rows.map(({ invitation, name, username }) => ({
      id: invitation.id,
      invitee: { id: invitation.inviteeUserId, name, username: username ?? '' },
      invitedBy: invitation.inviterName,
      activeFrom: iso(invitation.activeFrom),
      createdAt: iso(invitation.createdAt),
      expiresAt: iso(invitation.expiresAt),
      canCancel: viewer.role === 'ADMIN' || (viewer.userId !== null && invitation.inviterUserId === viewer.userId),
    }));
  }

  async snapshot(tripId: string, meId: string): Promise<TripSnapshot> {
    const [data, activityRows] = await Promise.all([
      this.load(tripId),
      this.db.select().from(activity).where(eq(activity.tripId, tripId)).orderBy(desc(activity.createdAt)).limit(60),
    ]);
    const me = data.members.find((m) => m.member.id === meId)?.member;
    if (!me) throw new ForbiddenError('You are not part of this trip');
    const invitations = await this.pendingInvitations(tripId, me);
    const input = this.reportInput(data);
    const ledger = computeLedger(input);
    const rowsById = new Map(data.expenses.map((row) => [row.id, row]));
    const expenseDtos: ExpenseDto[] = input.expenses
      .map((core): ExpenseDto | null => {
        const row = rowsById.get(core.id);
        if (!row) return null;
        const resolved = ledger.resolved.get(core.id);
        return {
          ...core,
          title: row.title,
          category: row.category,
          stopId: row.stopId,
          notes: row.notes,
          createdByMemberId: row.createdByMemberId,
          createdAt: iso(row.createdAt),
          version: row.version,
          shares: resolved?.shares ?? {},
          needsReview: resolved?.needsReview ?? false,
          reviewReason: resolved?.reviewReason ?? null,
        };
      })
      .filter((dto): dto is ExpenseDto => dto !== null)
      .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt) || Date.parse(b.createdAt) - Date.parse(a.createdAt));

    return {
      trip: toTripDto(data.trip),
      me: { memberId: me.id, role: me.role },
      members: data.members.map((m) => toMemberDto(m.member, data.periods, m.upiId)),
      stops: data.stops.map(toStopDto),
      legs: data.legs.map(toLegDto),
      expenses: expenseDtos,
      transfers: data.transfers.map(toTransferDto).sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt)),
      activity: activityRows.map(toActivityDto),
      invitations,
      ledger: ledger.members,
      plan: ledger.plan,
      settled: ledger.plan.length === 0,
      totalMinor: ledger.totalMinor,
    };
  }

  async report(tripId: string): Promise<TripReport> {
    return buildReport(this.reportInput(await this.load(tripId)));
  }

  async balances(tripId: string, db: Db = this.db): Promise<TripBalances> {
    const data = await this.load(tripId, db);
    return { data, ledger: computeLedger(this.reportInput(data)) };
  }

  summaryOf({ data, ledger }: TripBalances, memberId: string): TripSummaryDto {
    return {
      id: data.trip.id,
      name: data.trip.name,
      originLabel: data.trip.originLabel,
      destinationLabel: data.trip.destinationLabel,
      startDate: data.trip.startDate,
      endDate: data.trip.endDate,
      currency: data.trip.currency,
      status: data.trip.status,
      memberCount: data.members.filter((m) => m.member.exitedAt === null).length,
      totalMinor: ledger.totalMinor,
      myNet: ledger.members[memberId]?.net ?? 0,
      isDemo: data.trip.isDemo,
    };
  }

  async summary(tripId: string, memberId: string): Promise<TripSummaryDto> {
    return this.summaryOf(await this.balances(tripId), memberId);
  }
}
