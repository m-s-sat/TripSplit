import { randomUUID } from 'node:crypto';
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { formatMoney, type CreateExpenseInput, type ParticipantInput, type UpdateExpenseInput } from '@tripsplit/shared';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../core/errors';
import type { Db } from '../db/client';
import { expenseParticipants, expenses, members, type MemberRow, type TripRow } from '../db/schema';
import type { AccessService } from './access.service';
import type { ActivityService } from './activity.service';
import type { ExitedMembersGuard } from './exit-guard';
import type { NotificationService } from './notification.service';
import type { RouteService } from './route.service';
import type { SnapshotService } from './snapshot.service';
import type { TripChange } from './types';

type CreateExpense = Omit<CreateExpenseInput, 'isFixed'> & { isFixed: boolean };
type UpdateExpense = Omit<UpdateExpenseInput, 'isFixed'> & { isFixed: boolean };

export type ExpenseCreateOutcome = { kind: 'created'; change: TripChange } | { kind: 'replayed'; tripId: string; memberId: string };

interface ExpenseRefs {
  paidByMemberId: string;
  participants: ParticipantInput[];
  stopId?: string | null;
}

export class ExpenseService {
  constructor(
    private readonly db: Db,
    private readonly access: AccessService,
    private readonly activity: ActivityService,
    private readonly route: RouteService,
    private readonly snapshots: SnapshotService,
    private readonly notifications: NotificationService,
    private readonly guard: ExitedMembersGuard,
  ) {}

  async create(tripId: string, userId: string, input: CreateExpense): Promise<ExpenseCreateOutcome> {
    const { trip, member } = await this.access.membership(tripId, userId);
    if (input.id) {
      const [existing] = await this.db.select({ tripId: expenses.tripId }).from(expenses).where(eq(expenses.id, input.id));
      if (existing && existing.tripId !== trip.id) throw new ConflictError('That expense ID is already in use');
      if (existing) return { kind: 'replayed', tripId: trip.id, memberId: member.id };
    }
    this.assertMayForce(member, input.participants, new Set());
    this.access.assertOpen(trip);
    await this.validateRefs(trip.id, input);
    const id = input.id ?? randomUUID();
    const inserted = await this.guard.run(this.db, trip.id, 'EXPENSE', async (tx) => {
      const rows = await tx
        .insert(expenses)
        .values({
          id,
          tripId: trip.id,
          title: input.title,
          amountMinor: input.amountMinor,
          category: input.category,
          occurredAt: new Date(input.occurredAt),
          paidByMemberId: input.paidByMemberId,
          splitType: input.splitType,
          scope: input.scope,
          isFixed: input.isFixed,
          stopId: input.stopId ?? null,
          notes: input.notes ?? '',
          createdByMemberId: member.id,
        })
        .onConflictDoNothing({ target: expenses.id })
        .returning({ id: expenses.id });
      if (rows.length === 0) return false;
      await this.writeParticipants(tx, id, input.participants);
      await this.activity.log(
        {
          tripId: trip.id,
          actorMemberId: member.id,
          type: 'EXPENSE_ADDED',
          message: `${member.displayName} added ${input.title} (${formatMoney(input.amountMinor, trip.currency)})`,
        },
        tx,
      );
      return true;
    });
    if (!inserted) return { kind: 'replayed', tripId: trip.id, memberId: member.id };
    await this.notifySplit(trip, member, id, input.title, input.amountMinor);
    return { kind: 'created', change: { tripId: trip.id, actorMemberId: member.id, type: 'EXPENSE_ADDED' } };
  }

  private async notifySplit(trip: TripRow, actor: MemberRow, expenseId: string, title: string, amountMinor: number): Promise<void> {
    if (trip.isDemo) return;
    const { data, ledger } = await this.snapshots.balances(trip.id);
    const shares = ledger.resolved.get(expenseId)?.shares ?? {};
    const recipients = data.members
      .filter(
        ({ member }) =>
          (shares[member.id] ?? 0) > 0 && member.exitedAt === null && member.userId !== null && member.userId !== actor.userId,
      )
      .map(({ member }) => member.userId)
      .filter((userId): userId is string => userId !== null);
    await this.notifications.tripEvent(trip, [...new Set(recipients)], {
      type: 'EXPENSE_ADDED',
      actorName: actor.displayName,
      subject: title,
      amountMinor,
      currency: trip.currency,
    });
  }

  async update(tripId: string, expenseId: string, userId: string, input: UpdateExpense): Promise<TripChange> {
    const { trip, member } = await this.access.editableMembership(tripId, userId);
    await this.validateRefs(trip.id, input);
    await this.guard.run(this.db, trip.id, 'EXPENSE', async (tx) => {
      const [updated] = await tx
        .update(expenses)
        .set({
          title: input.title,
          amountMinor: input.amountMinor,
          category: input.category,
          occurredAt: new Date(input.occurredAt),
          paidByMemberId: input.paidByMemberId,
          splitType: input.splitType,
          scope: input.scope,
          isFixed: input.isFixed,
          stopId: input.stopId ?? null,
          notes: input.notes ?? '',
          updatedAt: new Date(),
          version: sql`${expenses.version} + 1`,
        })
        .where(
          and(eq(expenses.id, expenseId), eq(expenses.tripId, trip.id), eq(expenses.version, input.version), isNull(expenses.deletedAt)),
        )
        .returning();
      if (!updated) {
        const [current] = await tx
          .select({ id: expenses.id })
          .from(expenses)
          .where(and(eq(expenses.id, expenseId), eq(expenses.tripId, trip.id), isNull(expenses.deletedAt)));
        if (!current) throw new NotFoundError('This expense was deleted');
        throw new ConflictError('Someone else edited this expense just now. We loaded their version.');
      }
      if (member.role !== 'ADMIN') {
        const existing = await tx
          .select({ memberId: expenseParticipants.memberId })
          .from(expenseParticipants)
          .where(and(eq(expenseParticipants.expenseId, expenseId), eq(expenseParticipants.kind, 'FORCED_IN')));
        this.assertMayForce(member, input.participants, new Set(existing.map((row) => row.memberId)));
      }
      await tx.delete(expenseParticipants).where(eq(expenseParticipants.expenseId, expenseId));
      await this.writeParticipants(tx, expenseId, input.participants);
      await this.activity.log(
        { tripId: trip.id, actorMemberId: member.id, type: 'EXPENSE_UPDATED', message: `${member.displayName} edited ${input.title}` },
        tx,
      );
    });
    return { tripId: trip.id, actorMemberId: member.id, type: 'EXPENSE_UPDATED' };
  }

  async remove(tripId: string, expenseId: string, userId: string): Promise<TripChange> {
    const { trip, member } = await this.access.editableMembership(tripId, userId);
    await this.guard.run(this.db, trip.id, 'EXPENSE', async (tx) => {
      const [removed] = await tx
        .update(expenses)
        .set({ deletedAt: new Date(), version: sql`${expenses.version} + 1` })
        .where(and(eq(expenses.id, expenseId), eq(expenses.tripId, trip.id), isNull(expenses.deletedAt)))
        .returning();
      if (!removed) throw new NotFoundError('This expense was already deleted');
      await this.activity.log(
        { tripId: trip.id, actorMemberId: member.id, type: 'EXPENSE_DELETED', message: `${member.displayName} deleted ${removed.title}` },
        tx,
      );
    });
    return { tripId: trip.id, actorMemberId: member.id, type: 'EXPENSE_DELETED' };
  }

  async restore(tripId: string, expenseId: string, userId: string): Promise<TripChange> {
    const { trip, member } = await this.access.editableMembership(tripId, userId);
    await this.guard.run(this.db, trip.id, 'EXPENSE', async (tx) => {
      const [restored] = await tx
        .update(expenses)
        .set({ deletedAt: null, version: sql`${expenses.version} + 1` })
        .where(and(eq(expenses.id, expenseId), eq(expenses.tripId, trip.id), isNotNull(expenses.deletedAt)))
        .returning();
      if (!restored) throw new NotFoundError('There is nothing to restore');
      await this.activity.log(
        {
          tripId: trip.id,
          actorMemberId: member.id,
          type: 'EXPENSE_RESTORED',
          message: `${member.displayName} restored ${restored.title}`,
        },
        tx,
      );
    });
    return { tripId: trip.id, actorMemberId: member.id, type: 'EXPENSE_RESTORED' };
  }

  private assertMayForce(actor: MemberRow, participants: ParticipantInput[], alreadyForced: ReadonlySet<string>): void {
    if (actor.role === 'ADMIN') return;
    if (participants.some((p) => p.kind === 'FORCED_IN' && !alreadyForced.has(p.memberId))) {
      throw new ForbiddenError('Only a trip admin can include someone outside their dates');
    }
  }

  private async validateRefs(tripId: string, input: ExpenseRefs): Promise<void> {
    const rows = await this.db.select({ id: members.id }).from(members).where(eq(members.tripId, tripId));
    const ids = new Set(rows.map((row) => row.id));
    if (!ids.has(input.paidByMemberId)) throw new BadRequestError('The person who paid is not part of this trip');
    if (input.participants.some((p) => !ids.has(p.memberId))) throw new BadRequestError('Someone in the split is not part of this trip');
    if (input.stopId) await this.route.requireStop(tripId, input.stopId);
  }

  private async writeParticipants(db: Db, expenseId: string, participants: ParticipantInput[]): Promise<void> {
    if (participants.length === 0) return;
    await db.insert(expenseParticipants).values(
      participants.map((p) => ({
        expenseId,
        memberId: p.memberId,
        kind: p.kind,
        exactMinor: p.exactMinor ?? null,
        weight: p.weight ?? null,
      })),
    );
  }
}
