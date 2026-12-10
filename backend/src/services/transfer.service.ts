import { randomUUID } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { formatMoney, type TransferMethod } from '@tripsplit/shared';
import { BadRequestError, NotFoundError } from '../core/errors';
import type { Db } from '../db/client';
import { members, transfers, type TripRow } from '../db/schema';
import type { AccessService } from './access.service';
import type { ActivityService } from './activity.service';
import type { ExitedMembersGuard } from './exit-guard';
import type { NotificationService } from './notification.service';
import type { TripChange } from './types';

interface Party {
  id: string;
  name: string;
  userId: string | null;
  active: boolean;
}

export interface NewTransfer {
  fromMemberId: string;
  toMemberId: string;
  amountMinor: number;
  method: TransferMethod;
  paidAt?: string;
}

export class TransferService {
  private static readonly methodPhrase: Record<TransferMethod, string> = { UPI: ' by UPI', CASH: ' in cash', OTHER: '' };

  constructor(
    private readonly db: Db,
    private readonly access: AccessService,
    private readonly activity: ActivityService,
    private readonly notifications: NotificationService,
    private readonly guard: ExitedMembersGuard,
  ) {}

  async record(tripId: string, userId: string, input: NewTransfer): Promise<TripChange> {
    const { trip, member } = await this.access.editableMembership(tripId, userId);
    const rows = await this.db
      .select({ id: members.id, name: members.displayName, userId: members.userId, exitedAt: members.exitedAt })
      .from(members)
      .where(eq(members.tripId, trip.id));
    const parties = new Map<string, Party>(
      rows.map((row) => [row.id, { id: row.id, name: row.name, userId: row.userId, active: row.exitedAt === null }]),
    );
    const from = parties.get(input.fromMemberId);
    const to = parties.get(input.toMemberId);
    if (!from || !to) throw new BadRequestError('Both people need to be part of this trip');
    const fromName = from.name;
    const toName = to.name;
    await this.guard.run(this.db, trip.id, 'PAYMENT', async (tx) => {
      await tx.insert(transfers).values({
        id: randomUUID(),
        tripId: trip.id,
        fromMemberId: input.fromMemberId,
        toMemberId: input.toMemberId,
        amountMinor: input.amountMinor,
        method: input.method,
        paidAt: input.paidAt ? new Date(input.paidAt) : new Date(),
        createdByMemberId: member.id,
      });
      await this.activity.log(
        {
          tripId: trip.id,
          actorMemberId: member.id,
          type: 'TRANSFER_RECORDED',
          message: `${fromName} paid ${toName} ${formatMoney(input.amountMinor, trip.currency)}${TransferService.methodPhrase[input.method]}`,
        },
        tx,
      );
    });
    await this.notifyParties(trip, member.userId, member.displayName, from, to, input.amountMinor);
    return { tripId: trip.id, actorMemberId: member.id, type: 'TRANSFER_RECORDED' };
  }

  private async notifyParties(
    trip: TripRow,
    actorUserId: string | null,
    actorName: string,
    from: Party,
    to: Party,
    amountMinor: number,
  ): Promise<void> {
    const money = { amountMinor, currency: trip.currency, actorName };
    if (to.active && to.userId && to.userId !== actorUserId) {
      await this.notifications.tripEvent(trip, [to.userId], { ...money, type: 'PAYMENT_RECEIVED', subject: from.name });
    }
    if (from.active && from.userId && from.userId !== actorUserId && from.userId !== to.userId) {
      await this.notifications.tripEvent(trip, [from.userId], { ...money, type: 'PAYMENT_SENT', subject: to.name });
    }
  }

  async remove(tripId: string, transferId: string, userId: string): Promise<TripChange> {
    const { trip, member } = await this.access.editableMembership(tripId, userId);
    await this.guard.run(this.db, trip.id, 'PAYMENT', async (tx) => {
      const [removed] = await tx
        .update(transfers)
        .set({ deletedAt: new Date() })
        .where(and(eq(transfers.id, transferId), eq(transfers.tripId, trip.id), isNull(transfers.deletedAt)))
        .returning();
      if (!removed) throw new NotFoundError('This payment was already removed');
      await this.activity.log(
        {
          tripId: trip.id,
          actorMemberId: member.id,
          type: 'TRANSFER_DELETED',
          message: `${member.displayName} removed a ${formatMoney(removed.amountMinor, trip.currency)} payment`,
        },
        tx,
      );
    });
    return { tripId: trip.id, actorMemberId: member.id, type: 'TRANSFER_DELETED' };
  }
}
