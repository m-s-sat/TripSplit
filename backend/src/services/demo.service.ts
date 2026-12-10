import { randomUUID } from 'node:crypto';
import { and, eq, lt, notExists } from 'drizzle-orm';
import {
  DEMO_EXPENSES,
  DEMO_LEGS,
  DEMO_MEMBERS,
  DEMO_STOPS,
  DEMO_TRANSFERS,
  DEMO_TRIP,
  addDays,
  demoDayStart,
  demoInstant,
  demoStartDate,
  formatMoney,
  keysBetween,
  localDateOf,
  type ActivityType,
  type DemoStartDto,
} from '@tripsplit/shared';
import type { Db } from '../db/client';
import {
  activity,
  expenseParticipants,
  expenses,
  legs,
  members,
  stops,
  transfers,
  trips,
  users,
  type MemberRow,
  type UserRow,
} from '../db/schema';
import type { TokenService } from '../core/tokens';
import { dayPhrase } from '../utils/phrases';
import type { MemberService } from './member.service';
import type { TripService } from './trip.service';

const HOUR = 3_600_000;

export class DemoService {
  constructor(
    private readonly db: Db,
    private readonly tokens: TokenService,
    private readonly trips: TripService,
    private readonly members: MemberService,
  ) {}

  async start(now: number = Date.now()): Promise<DemoStartDto> {
    const db = this.db;
    const today = localDateOf(now, DEMO_TRIP.timezone);
    const startDate = demoStartDate(today);
    const endDate = addDays(startDate, DEMO_TRIP.dayCount - 1);
    const tripStart = Date.parse(demoDayStart(startDate, 1));

    const userRows = new Map<string, UserRow>();
    for (const persona of DEMO_MEMBERS) {
      const [user] = await db
        .insert(users)
        .values({ id: randomUUID(), name: persona.name, upiId: persona.upiId, isDemo: true })
        .returning();
      userRows.set(persona.key, user);
    }
    const adminPersona = DEMO_MEMBERS.find((m) => m.admin) ?? DEMO_MEMBERS[0];
    const admin = userRows.get(adminPersona.key);
    if (!admin) throw new Error('Demo admin missing');

    const created = await this.trips.createRecords(admin, {
      name: DEMO_TRIP.name,
      originLabel: DEMO_TRIP.originLabel,
      destinationLabel: DEMO_TRIP.destinationLabel,
      startDate,
      endDate,
      currency: DEMO_TRIP.currency,
      timezone: DEMO_TRIP.timezone,
      isDemo: true,
    });
    const trip = created.trip;

    return db.transaction(async (tx) => {
      const memberRows = new Map<string, MemberRow>();
      const createdAt = new Date(tripStart - 72 * HOUR);
      await tx.update(trips).set({ createdAt }).where(eq(trips.id, trip.id));
      await tx.update(members).set({ joinedAt: createdAt }).where(eq(members.id, created.member.id));
      memberRows.set(adminPersona.key, { ...created.member, joinedAt: createdAt });

      const feed: Array<{ at: Date; actor: string | null; type: ActivityType; message: string }> = [
        { at: createdAt, actor: created.member.id, type: 'TRIP_CREATED', message: `${adminPersona.name} created the trip` },
      ];

      for (const persona of DEMO_MEMBERS) {
        if (persona.key === adminPersona.key) continue;
        const user = userRows.get(persona.key);
        if (!user) continue;
        const activeFrom = demoDayStart(startDate, persona.joinDay);
        const joinedAt = persona.joinDay === 1 ? new Date(tripStart - 48 * HOUR) : new Date(Date.parse(activeFrom) + 8 * HOUR);
        const member = await this.members.insert(
          trip,
          {
            userId: user.id,
            displayName: persona.name,
            role: persona.admin ? 'ADMIN' : 'MEMBER',
            activeFrom,
            activeUntil: persona.leaveAfterDay === null ? null : demoDayStart(startDate, persona.leaveAfterDay + 1),
            joinedAt,
          },
          tx,
        );
        memberRows.set(persona.key, member);
        feed.push({
          at: joinedAt,
          actor: member.id,
          type: 'MEMBER_JOINED',
          message: `${persona.name} joined from ${dayPhrase(activeFrom, trip)}`,
        });
        if (persona.leaveAfterDay !== null) {
          feed.push({
            at: new Date(joinedAt.getTime() + HOUR),
            actor: member.id,
            type: 'MEMBER_LEFT',
            message: `${persona.name} leaves after Day ${persona.leaveAfterDay}`,
          });
        }
      }

      const memberId = (key: string): string => {
        const row = memberRows.get(key);
        if (!row) throw new Error(`Demo member ${key} missing`);
        return row.id;
      };

      const stopIds = new Map<string, string>();
      const middle = DEMO_STOPS.filter((s) => s.pinned === null);
      const middleKeys = keysBetween(created.origin.orderKey, created.destination.orderKey, middle.length);
      for (const stop of DEMO_STOPS) {
        const timing = {
          lat: stop.lat,
          lng: stop.lng,
          arriveAt: stop.arrive ? new Date(demoInstant(startDate, stop.arrive[0], stop.arrive[1])) : null,
          departAt: stop.depart ? new Date(demoInstant(startDate, stop.depart[0], stop.depart[1])) : null,
          notes: stop.notes,
        };
        if (stop.pinned) {
          const pinnedId = stop.pinned === 'ORIGIN' ? created.origin.id : created.destination.id;
          await tx
            .update(stops)
            .set({ ...timing, name: stop.name })
            .where(eq(stops.id, pinnedId));
          stopIds.set(stop.key, pinnedId);
          continue;
        }
        const id = randomUUID();
        await tx.insert(stops).values({ id, tripId: trip.id, name: stop.name, orderKey: middleKeys[middle.indexOf(stop)], ...timing });
        stopIds.set(stop.key, id);
      }
      const stopId = (key: string): string => {
        const id = stopIds.get(key);
        if (!id) throw new Error(`Demo stop ${key} missing`);
        return id;
      };

      for (const leg of DEMO_LEGS) {
        await tx.insert(legs).values({
          id: randomUUID(),
          tripId: trip.id,
          fromStopId: stopId(leg.from),
          toStopId: stopId(leg.to),
          mode: leg.mode,
          notes: leg.notes,
        });
      }

      for (const item of DEMO_EXPENSES) {
        const id = randomUUID();
        const occurredAt = new Date(demoInstant(startDate, item.day, item.time));
        const payer = memberId(item.paidBy);
        await tx.insert(expenses).values({
          id,
          tripId: trip.id,
          title: item.title,
          amountMinor: item.amountMinor,
          category: item.category,
          occurredAt,
          paidByMemberId: payer,
          splitType: item.splitType,
          scope: item.scope,
          isFixed: item.isFixed,
          stopId: item.stop ? stopId(item.stop) : null,
          notes: item.notes,
          createdByMemberId: payer,
          createdAt: new Date(occurredAt.getTime() + 15 * 60_000),
          updatedAt: new Date(occurredAt.getTime() + 15 * 60_000),
        });
        if (item.participants.length > 0) {
          await tx
            .insert(expenseParticipants)
            .values(
              item.participants.map((p) => ({ expenseId: id, memberId: memberId(p.member), kind: p.kind, exactMinor: null, weight: null })),
            );
        }
        const payerName = DEMO_MEMBERS.find((m) => m.key === item.paidBy)?.name ?? 'Someone';
        feed.push({
          at: new Date(occurredAt.getTime() + 15 * 60_000),
          actor: payer,
          type: 'EXPENSE_ADDED',
          message: `${payerName} added ${item.title} (${formatMoney(item.amountMinor, DEMO_TRIP.currency)})`,
        });
      }

      for (const transfer of DEMO_TRANSFERS) {
        const paidAt = new Date(demoInstant(startDate, transfer.day, transfer.time));
        await tx.insert(transfers).values({
          id: randomUUID(),
          tripId: trip.id,
          fromMemberId: memberId(transfer.from),
          toMemberId: memberId(transfer.to),
          amountMinor: transfer.amountMinor,
          method: transfer.method,
          paidAt,
          createdByMemberId: memberId(transfer.from),
          createdAt: paidAt,
        });
        const fromName = DEMO_MEMBERS.find((m) => m.key === transfer.from)?.name ?? 'Someone';
        const toName = DEMO_MEMBERS.find((m) => m.key === transfer.to)?.name ?? 'someone';
        feed.push({
          at: paidAt,
          actor: memberId(transfer.from),
          type: 'TRANSFER_RECORDED',
          message: `${fromName} paid ${toName} ${formatMoney(transfer.amountMinor, DEMO_TRIP.currency)} by UPI`,
        });
      }

      await tx.insert(activity).values(
        feed.map((entry) => ({
          id: randomUUID(),
          tripId: trip.id,
          actorMemberId: entry.actor,
          type: entry.type,
          message: entry.message,
          createdAt: entry.at,
        })),
      );

      return {
        tripId: trip.id,
        personas: DEMO_MEMBERS.map((persona) => {
          const user = userRows.get(persona.key);
          const member = memberRows.get(persona.key);
          if (!user || !member) throw new Error(`Demo persona ${persona.key} missing`);
          return {
            userId: user.id,
            memberId: member.id,
            name: persona.name,
            color: member.color,
            role: member.role,
            token: this.tokens.signDemo(user.id),
          };
        }),
      };
    });
  }

  async cleanup(olderThanHours: number, now: number = Date.now()): Promise<number> {
    const db = this.db;
    const cutoff = new Date(now - olderThanHours * HOUR);
    const removed = await db
      .delete(trips)
      .where(and(eq(trips.isDemo, true), lt(trips.updatedAt, cutoff)))
      .returning({ id: trips.id });
    await db
      .delete(users)
      .where(
        and(
          eq(users.isDemo, true),
          lt(users.createdAt, cutoff),
          notExists(db.select({ id: members.id }).from(members).where(eq(members.userId, users.id))),
        ),
      );
    return removed.length;
  }
}
