import { randomUUID } from 'node:crypto';
import { and, asc, eq, sql } from 'drizzle-orm';
import { MEMBER_COLORS, type ActivityType, type AddMemberInput, type Role, type UpdateMemberInput } from '@tripsplit/shared';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../core/errors';
import type { Db } from '../db/client';
import { isUniqueViolation } from '../db/errors';
import { memberPeriods, members, users, type MemberRow, type TripRow } from '../db/schema';
import { dayPhrase, leavingPhrase } from '../utils/phrases';
import type { AccessService } from './access.service';
import type { ActivityService } from './activity.service';
import type { AccountNotice, TripChange } from './types';

const STALE_MEMBER = 'Someone else edited this person just now. We loaded their version.';

export interface NewMember {
  userId: string | null;
  displayName: string;
  role: Role;
  activeFrom: string;
  activeUntil?: string | null;
  color?: string;
  joinedAt?: Date;
}

export interface AccountMemberInput {
  userId: string;
  activeFrom: string;
}

export interface AccountMemberOutcome {
  change: TripChange;
  notice: AccountNotice;
}

export class MemberService {
  constructor(
    private readonly db: Db,
    private readonly access: AccessService,
    private readonly activity: ActivityService,
  ) {}

  static nextColor(existing: Array<{ color: string }>): string {
    const used = new Set(existing.map((m) => m.color));
    return MEMBER_COLORS.find((color) => !used.has(color)) ?? MEMBER_COLORS[existing.length % MEMBER_COLORS.length];
  }

  async insert(trip: TripRow, input: NewMember, db: Db = this.db): Promise<MemberRow> {
    const existing = await db.select({ color: members.color }).from(members).where(eq(members.tripId, trip.id));
    const [member] = await db
      .insert(members)
      .values({
        id: randomUUID(),
        tripId: trip.id,
        userId: input.userId,
        displayName: input.displayName,
        role: input.role,
        color: input.color ?? MemberService.nextColor(existing),
        joinedAt: input.joinedAt,
      })
      .returning();
    await db.insert(memberPeriods).values({
      id: randomUUID(),
      tripId: trip.id,
      memberId: member.id,
      activeFrom: new Date(input.activeFrom),
      activeUntil: input.activeUntil ? new Date(input.activeUntil) : null,
    });
    return member;
  }

  async add(tripId: string, userId: string, input: AddMemberInput): Promise<TripChange> {
    const { trip, member: actor } = await this.access.editableMembership(tripId, userId);
    await this.db.transaction(async (tx) => {
      const added = await this.insert(
        trip,
        { userId: null, displayName: input.displayName, role: 'MEMBER', activeFrom: input.activeFrom },
        tx,
      );
      await this.activity.log(
        {
          tripId: trip.id,
          actorMemberId: actor.id,
          type: 'MEMBER_ADDED',
          message: `${actor.displayName} added ${added.displayName} from ${dayPhrase(input.activeFrom, trip)}`,
        },
        tx,
      );
    });
    return { tripId: trip.id, actorMemberId: actor.id, type: 'MEMBER_ADDED' };
  }

  async addAccount(tripId: string, userId: string, input: AccountMemberInput): Promise<AccountMemberOutcome> {
    const { trip, member: actor } = await this.access.editableMembership(tripId, userId);
    const [target] = await this.db.select().from(users).where(eq(users.id, input.userId));
    if (!target || target.isDemo || target.username === null) throw new NotFoundError('That account does not exist');
    const handle = `@${target.username}`;
    const alreadyThere = new ConflictError(`${handle} is already on this trip`);
    const [existing] = await this.db
      .select()
      .from(members)
      .where(and(eq(members.tripId, trip.id), eq(members.userId, target.id)));
    if (existing && existing.hiddenAt === null) throw alreadyThere;

    try {
      await this.db.transaction(async (tx) => {
        if (existing) {
          await tx
            .update(members)
            .set({ hiddenAt: null, version: sql`${members.version} + 1` })
            .where(eq(members.id, existing.id));
        } else {
          await this.insert(trip, { userId: target.id, displayName: target.name, role: 'MEMBER', activeFrom: input.activeFrom }, tx);
        }
        const message = existing
          ? `${actor.displayName} added ${handle} back to the trip`
          : `${actor.displayName} added ${handle} from ${dayPhrase(input.activeFrom, trip)}`;
        await this.activity.log({ tripId: trip.id, actorMemberId: actor.id, type: 'MEMBER_ADDED', message }, tx);
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw alreadyThere;
      throw error;
    }
    return {
      change: { tripId: trip.id, actorMemberId: actor.id, type: 'MEMBER_ADDED' },
      notice: { userId: target.id, event: { tripId: trip.id, tripName: trip.name, change: 'ADDED', byName: actor.displayName } },
    };
  }

  async update(tripId: string, memberId: string, userId: string, input: UpdateMemberInput): Promise<TripChange> {
    const { trip, member: actor } = await this.access.editableMembership(tripId, userId);
    const target = await this.access.tripMember(trip.id, memberId);
    const isSelf = target.id === actor.id;
    const isAdmin = actor.role === 'ADMIN';
    if (!isSelf && !isAdmin) throw new ForbiddenError('You can only change your own details');
    if (input.role !== undefined && input.role !== target.role && !isAdmin) throw new ForbiddenError('Only admins can change roles');
    if (target.version !== input.version) throw new ConflictError(STALE_MEMBER);

    const name = input.displayName ?? target.displayName;
    let type: ActivityType = 'MEMBER_UPDATED';
    let message = isSelf ? `${actor.displayName} updated their details` : `${actor.displayName} updated ${target.displayName}`;

    await this.db.transaction(async (tx) => {
      if (input.role === 'MEMBER' && target.role === 'ADMIN') await this.assertAnotherAdmin(tx, trip.id);

      const [updated] = await tx
        .update(members)
        .set({ displayName: name, role: input.role ?? target.role, version: sql`${members.version} + 1` })
        .where(and(eq(members.id, target.id), eq(members.tripId, trip.id), eq(members.version, input.version)))
        .returning({ id: members.id });
      if (!updated) throw new ConflictError(STALE_MEMBER);

      if (input.activeFrom !== undefined || input.activeUntil !== undefined) {
        const periods = await this.periodsOf(tx, target.id);
        const latest = periods[periods.length - 1];
        const previous = periods.length > 1 ? periods[periods.length - 2] : null;
        if (!latest) throw new BadRequestError('This person has no time on the trip yet');
        const from = input.activeFrom !== undefined ? new Date(input.activeFrom) : latest.activeFrom;
        const until =
          input.activeUntil === undefined ? latest.activeUntil : input.activeUntil === null ? null : new Date(input.activeUntil);
        if (until && until.getTime() <= from.getTime()) throw new BadRequestError('The leaving time must be after the joining time');
        if (previous?.activeUntil && from.getTime() < previous.activeUntil.getTime()) {
          throw new BadRequestError('This overlaps an earlier stint on the trip');
        }
        await tx.update(memberPeriods).set({ activeFrom: from, activeUntil: until }).where(eq(memberPeriods.id, latest.id));
        if (until && !latest.activeUntil) {
          type = 'MEMBER_LEFT';
          message = `${name} leaves ${leavingPhrase(until, trip)}`;
        } else if (!until && latest.activeUntil) {
          message = `${name} is staying until the end`;
        } else if (from.getTime() !== latest.activeFrom.getTime()) {
          message = `${name} now joins from ${dayPhrase(from.toISOString(), trip)}`;
        }
      }

      if (input.role !== undefined && input.role !== target.role) {
        message =
          input.role === 'ADMIN'
            ? `${actor.displayName} made ${target.displayName} an admin`
            : `${target.displayName} is no longer an admin`;
      }
      await this.activity.log({ tripId: trip.id, actorMemberId: actor.id, type, message }, tx);
    });
    return { tripId: trip.id, actorMemberId: actor.id, type };
  }

  async rejoin(tripId: string, memberId: string, userId: string, activeFrom: string): Promise<TripChange> {
    const { trip, member: actor } = await this.access.editableMembership(tripId, userId);
    const target = await this.access.tripMember(trip.id, memberId);
    if (target.id !== actor.id && actor.role !== 'ADMIN') throw new ForbiddenError('Only admins can bring someone else back');
    await this.db.transaction(async (tx) => {
      const periods = await this.periodsOf(tx, target.id);
      const latest = periods[periods.length - 1];
      if (!latest || !latest.activeUntil) throw new BadRequestError(`${target.displayName} is still on the trip`);
      const from = new Date(activeFrom);
      if (from.getTime() < latest.activeUntil.getTime()) throw new BadRequestError('They can only rejoin after they left');
      await tx
        .insert(memberPeriods)
        .values({ id: randomUUID(), tripId: trip.id, memberId: target.id, activeFrom: from, activeUntil: null });
      await tx
        .update(members)
        .set({ version: sql`${members.version} + 1` })
        .where(eq(members.id, target.id));
      await this.activity.log(
        {
          tripId: trip.id,
          actorMemberId: actor.id,
          type: 'MEMBER_REJOINED',
          message: `${target.displayName} rejoined from ${dayPhrase(activeFrom, trip)}`,
        },
        tx,
      );
    });
    return { tripId: trip.id, actorMemberId: actor.id, type: 'MEMBER_REJOINED' };
  }

  private periodsOf(db: Db, memberId: string) {
    return db.select().from(memberPeriods).where(eq(memberPeriods.memberId, memberId)).orderBy(asc(memberPeriods.activeFrom));
  }

  private async assertAnotherAdmin(db: Db, tripId: string): Promise<void> {
    const admins = await db
      .select({ id: members.id })
      .from(members)
      .where(and(eq(members.tripId, tripId), eq(members.role, 'ADMIN')));
    if (admins.length <= 1) throw new BadRequestError('A trip needs at least one admin. Make someone else an admin first.');
  }
}
