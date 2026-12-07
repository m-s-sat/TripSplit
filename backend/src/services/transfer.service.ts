import { randomUUID } from 'node:crypto';
import { and, eq, isNull } from 'drizzle-orm';
import { formatMoney, type TransferMethod } from '@tripsplit/shared';
import { BadRequestError, NotFoundError } from '../core/errors';
import type { Db } from '../db/client';
import { members, transfers } from '../db/schema';
import type { AccessService } from './access.service';
import type { ActivityService } from './activity.service';
import type { TripChange } from './types';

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
  ) {}

  async record(tripId: string, userId: string, input: NewTransfer): Promise<TripChange> {
    const { trip, member } = await this.access.editableMembership(tripId, userId);
    const rows = await this.db.select({ id: members.id, name: members.displayName }).from(members).where(eq(members.tripId, trip.id));
    const names = new Map(rows.map((row) => [row.id, row.name]));
    const fromName = names.get(input.fromMemberId);
    const toName = names.get(input.toMemberId);
    if (!fromName || !toName) throw new BadRequestError('Both people need to be part of this trip');
    await this.db.transaction(async (tx) => {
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
    return { tripId: trip.id, actorMemberId: member.id, type: 'TRANSFER_RECORDED' };
  }

  async remove(tripId: string, transferId: string, userId: string): Promise<TripChange> {
    const { trip, member } = await this.access.editableMembership(tripId, userId);
    await this.db.transaction(async (tx) => {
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
