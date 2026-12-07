import { randomUUID } from 'node:crypto';
import { and, eq, isNull, sql } from 'drizzle-orm';
import {
  MODE_INFO,
  canInsertBetween,
  keyBetween,
  keysBetween,
  sortStops,
  type CreateStopInput,
  type MoveStopInput,
  type UpdateStopInput,
  type UpsertLegInput,
} from '@tripsplit/shared';
import { BadRequestError, ConflictError, NotFoundError } from '../core/errors';
import type { Db } from '../db/client';
import { expenses, legs, stops, trips, type StopRow } from '../db/schema';
import { toDateOrNull } from '../mappers/dto';
import type { AccessService } from './access.service';
import type { ActivityService } from './activity.service';
import type { TripChange } from './types';

interface Slot {
  after: StopRow;
  before: StopRow;
  key: string;
}

interface SlotRequest {
  excludeId?: string;
  afterStopId?: string | null;
  beforeStopId?: string | null;
}

export class RouteService {
  constructor(
    private readonly db: Db,
    private readonly access: AccessService,
    private readonly activity: ActivityService,
  ) {}

  async addStop(tripId: string, userId: string, input: CreateStopInput): Promise<TripChange> {
    const { trip, member } = await this.access.editableMembership(tripId, userId);
    await this.db.transaction(async (tx) => {
      const slot = await this.resolveSlot(tx, trip.id, { afterStopId: input.afterStopId, beforeStopId: input.beforeStopId });
      const id = randomUUID();
      await tx.insert(stops).values({
        id,
        tripId: trip.id,
        name: input.name,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        orderKey: slot.key,
        arriveAt: toDateOrNull(input.arriveAt),
        departAt: toDateOrNull(input.departAt),
        stayMinutes: input.stayMinutes ?? null,
        notes: input.notes ?? '',
      });
      await this.copyLegMode(
        tx,
        trip.id,
        [slot.after.id, slot.before.id],
        [
          [slot.after.id, id],
          [id, slot.before.id],
        ],
      );
      await this.activity.log(
        {
          tripId: trip.id,
          actorMemberId: member.id,
          type: 'STOP_ADDED',
          message: `${member.displayName} added ${input.name} between ${slot.after.name} and ${slot.before.name}`,
        },
        tx,
      );
    });
    return { tripId: trip.id, actorMemberId: member.id, type: 'STOP_ADDED' };
  }

  async updateStop(tripId: string, stopId: string, userId: string, input: UpdateStopInput): Promise<TripChange> {
    const { trip, member } = await this.access.editableMembership(tripId, userId);
    await this.db.transaction(async (tx) => {
      const stop = await this.requireStop(trip.id, stopId, tx);
      const [updated] = await tx
        .update(stops)
        .set({
          name: input.name ?? stop.name,
          lat: input.lat === undefined ? stop.lat : input.lat,
          lng: input.lng === undefined ? stop.lng : input.lng,
          arriveAt: input.arriveAt === undefined ? stop.arriveAt : toDateOrNull(input.arriveAt),
          departAt: input.departAt === undefined ? stop.departAt : toDateOrNull(input.departAt),
          stayMinutes: input.stayMinutes === undefined ? stop.stayMinutes : input.stayMinutes,
          notes: input.notes ?? stop.notes,
          updatedAt: new Date(),
          version: sql`${stops.version} + 1`,
        })
        .where(and(eq(stops.id, stop.id), eq(stops.version, input.version)))
        .returning();
      if (!updated) throw new ConflictError(`Someone else just edited ${stop.name}. We loaded their changes.`);
      if (stop.pinned && input.name && input.name !== stop.name) {
        await tx
          .update(trips)
          .set(stop.pinned === 'ORIGIN' ? { originLabel: input.name } : { destinationLabel: input.name })
          .where(eq(trips.id, trip.id));
      }
      await this.activity.log(
        { tripId: trip.id, actorMemberId: member.id, type: 'STOP_UPDATED', message: `${member.displayName} updated ${updated.name}` },
        tx,
      );
    });
    return { tripId: trip.id, actorMemberId: member.id, type: 'STOP_UPDATED' };
  }

  async moveStop(tripId: string, stopId: string, userId: string, input: MoveStopInput): Promise<TripChange> {
    const { trip, member } = await this.access.editableMembership(tripId, userId);
    await this.db.transaction(async (tx) => {
      const stop = await this.requireStop(trip.id, stopId, tx);
      if (stop.pinned) throw new BadRequestError('The start and end of the trip stay in place');
      const old = await this.neighboursOf(tx, trip.id, stop.id);
      const slot = await this.resolveSlot(tx, trip.id, {
        excludeId: stop.id,
        afterStopId: input.afterStopId,
        beforeStopId: input.beforeStopId,
      });
      if (old.prev?.id === slot.after.id && old.next?.id === slot.before.id) return;
      await tx.update(stops).set({ orderKey: slot.key, updatedAt: new Date() }).where(eq(stops.id, stop.id));
      if (old.prev && old.next) await this.copyLegMode(tx, trip.id, [old.prev.id, stop.id], [[old.prev.id, old.next.id]]);
      await this.copyLegMode(
        tx,
        trip.id,
        [slot.after.id, slot.before.id],
        [
          [slot.after.id, stop.id],
          [stop.id, slot.before.id],
        ],
      );
      await this.activity.log(
        {
          tripId: trip.id,
          actorMemberId: member.id,
          type: 'STOP_MOVED',
          message: `${member.displayName} moved ${stop.name} to after ${slot.after.name}`,
        },
        tx,
      );
    });
    return { tripId: trip.id, actorMemberId: member.id, type: 'STOP_MOVED' };
  }

  async removeStop(tripId: string, stopId: string, userId: string): Promise<TripChange> {
    const { trip, member } = await this.access.editableMembership(tripId, userId);
    await this.db.transaction(async (tx) => {
      const stop = await this.requireStop(trip.id, stopId, tx);
      if (stop.pinned) throw new BadRequestError('The start and end of the trip cannot be removed. Rename them instead.');
      const { prev, next } = await this.neighboursOf(tx, trip.id, stop.id);
      await tx.update(stops).set({ deletedAt: new Date(), updatedAt: new Date() }).where(eq(stops.id, stop.id));
      await tx.update(expenses).set({ stopId: null }).where(eq(expenses.stopId, stop.id));
      if (prev && next) await this.copyLegMode(tx, trip.id, [prev.id, stop.id], [[prev.id, next.id]]);
      await this.activity.log(
        { tripId: trip.id, actorMemberId: member.id, type: 'STOP_REMOVED', message: `${member.displayName} removed ${stop.name}` },
        tx,
      );
    });
    return { tripId: trip.id, actorMemberId: member.id, type: 'STOP_REMOVED' };
  }

  async reorder(tripId: string, userId: string, order: string[]): Promise<TripChange> {
    const { trip, member } = await this.access.editableMembership(tripId, userId);
    await this.db.transaction(async (tx) => {
      await this.reorderMiddle(tx, trip.id, order);
      await this.activity.log(
        { tripId: trip.id, actorMemberId: member.id, type: 'ROUTE_REORDERED', message: `${member.displayName} reordered the route` },
        tx,
      );
    });
    return { tripId: trip.id, actorMemberId: member.id, type: 'ROUTE_REORDERED' };
  }

  async setLeg(tripId: string, userId: string, input: UpsertLegInput): Promise<TripChange> {
    const { trip, member } = await this.access.editableMembership(tripId, userId);
    if (input.fromStopId === input.toStopId) throw new BadRequestError('A leg needs two different stops');
    await this.db.transaction(async (tx) => {
      const from = await this.requireStop(trip.id, input.fromStopId, tx);
      const to = await this.requireStop(trip.id, input.toStopId, tx);
      await tx
        .insert(legs)
        .values({ id: randomUUID(), tripId: trip.id, fromStopId: from.id, toStopId: to.id, mode: input.mode, notes: input.notes ?? '' })
        .onConflictDoUpdate({
          target: [legs.tripId, legs.fromStopId, legs.toStopId],
          set: {
            mode: input.mode,
            notes: input.notes === undefined ? sql`${legs.notes}` : input.notes,
            updatedAt: new Date(),
            version: sql`${legs.version} + 1`,
          },
        });
      await this.activity.log(
        {
          tripId: trip.id,
          actorMemberId: member.id,
          type: 'LEG_UPDATED',
          message: `${member.displayName} set ${from.name} to ${to.name} as ${MODE_INFO[input.mode].label.toLowerCase()}`,
        },
        tx,
      );
    });
    return { tripId: trip.id, actorMemberId: member.id, type: 'LEG_UPDATED' };
  }

  async requireStop(tripId: string, stopId: string, db: Db = this.db): Promise<StopRow> {
    const [stop] = await db
      .select()
      .from(stops)
      .where(and(eq(stops.tripId, tripId), eq(stops.id, stopId), isNull(stops.deletedAt)));
    if (!stop) throw new NotFoundError('That stop is no longer on the route');
    return stop;
  }

  private async activeStops(db: Db, tripId: string): Promise<StopRow[]> {
    const rows = await db
      .select()
      .from(stops)
      .where(and(eq(stops.tripId, tripId), isNull(stops.deletedAt)));
    return sortStops(rows);
  }

  private async rebalance(db: Db, list: StopRow[]): Promise<StopRow[]> {
    const keys = keysBetween(null, null, list.length);
    const next: StopRow[] = [];
    for (let i = 0; i < list.length; i++) {
      await db.update(stops).set({ orderKey: keys[i] }).where(eq(stops.id, list[i].id));
      next.push({ ...list[i], orderKey: keys[i] });
    }
    return next;
  }

  private async resolveSlot(db: Db, tripId: string, request: SlotRequest): Promise<Slot> {
    let list = (await this.activeStops(db, tripId)).filter((s) => s.id !== request.excludeId);
    let index: number;
    if (request.afterStopId) {
      const at = list.findIndex((s) => s.id === request.afterStopId);
      if (at < 0) throw new BadRequestError('The stop you picked was just removed. Try again.');
      index = at + 1;
    } else if (request.beforeStopId) {
      const at = list.findIndex((s) => s.id === request.beforeStopId);
      if (at < 0) throw new BadRequestError('The stop you picked was just removed. Try again.');
      index = at;
    } else {
      const destination = list.findIndex((s) => s.pinned === 'DESTINATION');
      index = destination >= 0 ? destination : list.length;
    }
    if (index <= 0 || index >= list.length) throw new BadRequestError('Stops go between the start and the end of the trip');
    if (!canInsertBetween(list[index - 1].orderKey, list[index].orderKey)) list = await this.rebalance(db, list);
    const after = list[index - 1];
    const before = list[index];
    return { after, before, key: keyBetween(after.orderKey, before.orderKey) };
  }

  private async neighboursOf(db: Db, tripId: string, stopId: string): Promise<{ prev: StopRow | null; next: StopRow | null }> {
    const list = await this.activeStops(db, tripId);
    const at = list.findIndex((s) => s.id === stopId);
    if (at < 0) return { prev: null, next: null };
    return { prev: list[at - 1] ?? null, next: list[at + 1] ?? null };
  }

  private async copyLegMode(db: Db, tripId: string, source: [string, string], targets: Array<[string, string]>): Promise<void> {
    const [leg] = await db
      .select()
      .from(legs)
      .where(and(eq(legs.tripId, tripId), eq(legs.fromStopId, source[0]), eq(legs.toStopId, source[1])));
    if (!leg) return;
    for (const [fromStopId, toStopId] of targets) {
      if (fromStopId === toStopId) continue;
      await db
        .insert(legs)
        .values({ id: randomUUID(), tripId, fromStopId, toStopId, mode: leg.mode })
        .onConflictDoNothing({ target: [legs.tripId, legs.fromStopId, legs.toStopId] });
    }
  }

  private async reorderMiddle(db: Db, tripId: string, order: string[]): Promise<void> {
    const list = await this.activeStops(db, tripId);
    const origin = list.find((s) => s.pinned === 'ORIGIN') ?? null;
    const destination = list.find((s) => s.pinned === 'DESTINATION') ?? null;
    const middle = list.filter((s) => s.pinned === null);
    const ids = new Set(middle.map((s) => s.id));
    if (order.length !== middle.length || new Set(order).size !== order.length || !order.every((id) => ids.has(id))) {
      throw new BadRequestError('The route changed while you were editing. Refresh and try again.');
    }
    if (order.length === 0) return;
    const low = origin?.orderKey ?? null;
    const high = destination?.orderKey ?? null;
    if (canInsertBetween(low, high)) {
      const keys = keysBetween(low, high, order.length);
      for (let i = 0; i < order.length; i++) await db.update(stops).set({ orderKey: keys[i] }).where(eq(stops.id, order[i]));
      return;
    }
    const full = [origin, ...order.map((id) => middle.find((s) => s.id === id)), destination].filter((s): s is StopRow => Boolean(s));
    await this.rebalance(db, full);
  }
}
