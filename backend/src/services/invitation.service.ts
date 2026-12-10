import { randomUUID } from 'node:crypto';
import { and, count, desc, eq, gt, inArray, isNull, lte } from 'drizzle-orm';
import {
  INVITATION_TTL_DAYS,
  PENDING_INVITES_PER_TRIP,
  REINVITE_AFTER_DECLINE_HOURS,
  type InvitationDto,
  type InvitationStatus,
  type JoinResultDto,
  type SendInvitationInput,
} from '@tripsplit/shared';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError, TooManyRequestsError, TripLockedError } from '../core/errors';
import type { Db } from '../db/client';
import { isUniqueViolation } from '../db/errors';
import { members, tripInvitations, trips, users, type InvitationRow, type MemberRow, type TripRow, type UserRow } from '../db/schema';
import type { Clock } from '../infra/clock';
import type { Mailer } from '../infra/mail/mailer';
import { tripInviteEmail } from '../infra/mail/templates';
import type { KeyValueStore } from '../infra/store/key-value-store';
import { iso } from '../mappers/dto';
import { dayPhrase, tripDatesPhrase } from '../utils/phrases';
import type { AccessService } from './access.service';
import type { ActivityService } from './activity.service';
import type { ExitedMembersGuard } from './exit-guard';
import { DAILY_INVITE_LIMIT, consumeDailyInvite } from './invite-limits';
import type { MemberService } from './member.service';
import { invitationStatusOf, type NotificationService } from './notification.service';
import type { AccountNotice, TripChange, TripSignal } from './types';

export interface InvitationAcceptance {
  result: JoinResultDto;
  change: TripChange | null;
  notice: AccountNotice;
}

export interface InvitationDecline {
  invitation: InvitationDto;
  signal: TripSignal;
}

interface InvitationWithTrip {
  invitation: InvitationRow;
  trip: TripRow;
}

const HOUR_MS = 3600 * 1000;
const DAY_MS = 24 * HOUR_MS;

export const ANSWERED_INVITE = 'This invite was just answered. Reload to see the latest.';
export const GONE_INVITE = 'This invite was already answered, cancelled or has expired';

const STATUS_MESSAGES: Record<Exclude<InvitationStatus, 'PENDING'>, string> = {
  ACCEPTED: 'You already accepted this invite',
  DECLINED: 'You already declined this invite. Ask for a new one if you change your mind.',
  CANCELLED: 'This invite was cancelled by the person who sent it',
  EXPIRED: 'This invite expired. Ask for a new one.',
};

function handleOf(user: Pick<UserRow, 'username' | 'name'>): string {
  return user.username ? `@${user.username}` : user.name;
}

export class InvitationService {
  constructor(
    private readonly db: Db,
    private readonly access: AccessService,
    private readonly activity: ActivityService,
    private readonly members: MemberService,
    private readonly notifications: NotificationService,
    private readonly guard: ExitedMembersGuard,
    private readonly store: KeyValueStore,
    private readonly mailer: Mailer,
    private readonly appUrl: string,
    private readonly clock: Clock,
  ) {}

  async send(tripId: string, userId: string, input: SendInvitationInput): Promise<TripChange> {
    const { trip, member: actor } = await this.access.editableMembership(tripId, userId);
    if (trip.isDemo) throw new BadRequestError('Invites are turned off in demo trips. Share the join code instead.');
    const [target] = await this.db.select().from(users).where(eq(users.id, input.userId));
    if (!target || target.isDemo || target.username === null) throw new NotFoundError('That account does not exist');
    if (target.id === userId) throw new BadRequestError('You are already on this trip');
    const handle = handleOf(target);
    const [existing] = await this.db
      .select({ exitedAt: members.exitedAt })
      .from(members)
      .where(and(eq(members.tripId, trip.id), eq(members.userId, target.id)));
    if (existing && existing.exitedAt === null) throw new ConflictError(`${handle} is already on this trip`);

    const now = this.clock();
    await this.expireStale(trip.id, now);
    const waiting = new ConflictError(`${handle} already has an invite waiting`);
    const [pending] = await this.db
      .select({ id: tripInvitations.id })
      .from(tripInvitations)
      .where(and(eq(tripInvitations.tripId, trip.id), eq(tripInvitations.inviteeUserId, target.id), eq(tripInvitations.status, 'PENDING')));
    if (pending) throw waiting;
    const [declined] = await this.db
      .select({ respondedAt: tripInvitations.respondedAt })
      .from(tripInvitations)
      .where(
        and(
          eq(tripInvitations.tripId, trip.id),
          eq(tripInvitations.inviteeUserId, target.id),
          eq(tripInvitations.status, 'DECLINED'),
          gt(tripInvitations.respondedAt, new Date(now - REINVITE_AFTER_DECLINE_HOURS * HOUR_MS)),
        ),
      )
      .orderBy(desc(tripInvitations.respondedAt))
      .limit(1);
    if (declined?.respondedAt) {
      const hours = Math.max(1, Math.ceil((declined.respondedAt.getTime() + REINVITE_AFTER_DECLINE_HOURS * HOUR_MS - now) / HOUR_MS));
      throw new TooManyRequestsError(
        `${handle} declined a recent invite. You can invite them again in ${hours} hour${hours === 1 ? '' : 's'}.`,
      );
    }
    const [open] = await this.db
      .select({ total: count() })
      .from(tripInvitations)
      .where(and(eq(tripInvitations.tripId, trip.id), eq(tripInvitations.status, 'PENDING')));
    if (Number(open?.total ?? 0) >= PENDING_INVITES_PER_TRIP) {
      throw new TooManyRequestsError(`This trip already has ${PENDING_INVITES_PER_TRIP} invites waiting. Cancel some before sending more.`);
    }
    await consumeDailyInvite(this.store, userId, DAILY_INVITE_LIMIT);

    const id = randomUUID();
    try {
      await this.db.transaction(async (tx) => {
        await tx.insert(tripInvitations).values({
          id,
          tripId: trip.id,
          inviterUserId: userId,
          inviterName: actor.displayName,
          inviteeUserId: target.id,
          activeFrom: new Date(input.activeFrom),
          createdAt: new Date(now),
          expiresAt: new Date(now + INVITATION_TTL_DAYS * DAY_MS),
        });
        await this.activity.log(
          { tripId: trip.id, actorMemberId: actor.id, type: 'MEMBER_INVITED', message: `${actor.displayName} invited ${handle}` },
          tx,
        );
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw waiting;
      throw error;
    }
    await this.notifications.tripEvent(trip, [target.id], { type: 'TRIP_INVITE', actorName: actor.displayName, invitationId: id });
    void this.emailInvitee(trip, actor, target);
    return { tripId: trip.id, actorMemberId: actor.id, type: 'MEMBER_INVITED' };
  }

  async cancel(tripId: string, invitationId: string, userId: string): Promise<TripChange> {
    const { trip, member } = await this.access.membership(tripId, userId);
    const now = this.clock();
    const [row] = await this.db
      .select({ invitation: tripInvitations, username: users.username, name: users.name })
      .from(tripInvitations)
      .innerJoin(users, eq(users.id, tripInvitations.inviteeUserId))
      .where(and(eq(tripInvitations.id, invitationId), eq(tripInvitations.tripId, trip.id)));
    if (!row || invitationStatusOf(row.invitation, now) !== 'PENDING') throw new NotFoundError(GONE_INVITE);
    if (member.role !== 'ADMIN' && row.invitation.inviterUserId !== userId) {
      throw new ForbiddenError('Only the person who sent this invite or an admin can cancel it');
    }
    await this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(tripInvitations)
        .set({ status: 'CANCELLED', respondedAt: new Date(now) })
        .where(and(eq(tripInvitations.id, invitationId), eq(tripInvitations.status, 'PENDING')))
        .returning({ id: tripInvitations.id });
      if (!updated) throw new NotFoundError(GONE_INVITE);
      await this.activity.log(
        {
          tripId: trip.id,
          actorMemberId: member.id,
          type: 'INVITE_CANCELLED',
          message: `${member.displayName} cancelled the invite for ${handleOf(row)}`,
        },
        tx,
      );
    });
    await this.notifications.markInvitationRead(row.invitation.inviteeUserId, invitationId);
    return { tripId: trip.id, actorMemberId: member.id, type: 'INVITE_CANCELLED' };
  }

  async mine(userId: string): Promise<InvitationDto[]> {
    const now = this.clock();
    const rows = await this.db
      .select({ invitation: tripInvitations, trip: trips })
      .from(tripInvitations)
      .innerJoin(trips, eq(trips.id, tripInvitations.tripId))
      .where(
        and(eq(tripInvitations.inviteeUserId, userId), eq(tripInvitations.status, 'PENDING'), gt(tripInvitations.expiresAt, new Date(now))),
      )
      .orderBy(desc(tripInvitations.createdAt));
    return this.describe(rows, now);
  }

  async accept(invitationId: string, userId: string): Promise<InvitationAcceptance> {
    const user = await this.access.user(userId);
    const now = this.clock();
    const { invitation, trip } = await this.ownInvitation(invitationId, userId);
    const status = invitationStatusOf(invitation, now);
    if (status !== 'PENDING') throw new ConflictError(STATUS_MESSAGES[status]);
    if (trip.status === 'CLOSED') throw new TripLockedError();
    const [existing] = await this.db
      .select()
      .from(members)
      .where(and(eq(members.tripId, trip.id), eq(members.userId, userId)));

    let outcome: { memberId: string; joined: boolean };
    try {
      outcome = await this.guard.run(this.db, trip.id, 'INVITE', async (tx) => {
        const [taken] = await tx
          .update(tripInvitations)
          .set({ status: 'ACCEPTED', respondedAt: new Date(now) })
          .where(and(eq(tripInvitations.id, invitation.id), eq(tripInvitations.status, 'PENDING')))
          .returning({ id: tripInvitations.id });
        if (!taken) throw new ConflictError(ANSWERED_INVITE);
        if (existing && existing.exitedAt === null) return { memberId: existing.id, joined: false };
        const member = existing ? await this.reactivate(tx, existing) : await this.join(tx, trip, user, invitation);
        const message = existing
          ? `${member.displayName} accepted the invite and came back`
          : `${member.displayName} accepted the invite and joined from ${dayPhrase(iso(invitation.activeFrom), trip)}`;
        await this.activity.log({ tripId: trip.id, actorMemberId: member.id, type: 'MEMBER_JOINED', message }, tx);
        return { memberId: member.id, joined: true };
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictError('You are already on this trip');
      throw error;
    }

    await this.notifications.markInvitationRead(userId, invitation.id);
    await this.tellInviter(trip, invitation, 'INVITE_ACCEPTED', user);
    if (outcome.joined) {
      const admins = await this.notifications.audience(trip.id, { exclude: [userId, invitation.inviterUserId], adminsOnly: true });
      await this.notifications.tripEvent(trip, admins, { type: 'MEMBER_JOINED', actorName: user.name });
    }
    return {
      result: { tripId: trip.id, memberId: outcome.memberId },
      change: outcome.joined ? { tripId: trip.id, actorMemberId: outcome.memberId, type: 'MEMBER_JOINED' } : null,
      notice: { userId, event: { tripId: trip.id, tripName: trip.name, change: 'ADDED', byName: invitation.inviterName } },
    };
  }

  async decline(invitationId: string, userId: string): Promise<InvitationDecline> {
    const user = await this.access.user(userId);
    const now = this.clock();
    const row = await this.ownInvitation(invitationId, userId);
    const status = invitationStatusOf(row.invitation, now);
    if (status !== 'PENDING') throw new ConflictError(STATUS_MESSAGES[status]);
    const [updated] = await this.db
      .update(tripInvitations)
      .set({ status: 'DECLINED', respondedAt: new Date(now) })
      .where(and(eq(tripInvitations.id, invitationId), eq(tripInvitations.status, 'PENDING')))
      .returning();
    if (!updated) throw new ConflictError(ANSWERED_INVITE);
    await this.notifications.markInvitationRead(userId, invitationId);
    await this.tellInviter(row.trip, row.invitation, 'INVITE_DECLINED', user);
    const [invitation] = await this.describe([{ invitation: updated, trip: row.trip }], now);
    return { invitation, signal: { tripId: row.trip.id, actorMemberId: null, type: 'INVITE_DECLINED' } };
  }

  async settleForJoin(trip: TripRow, user: UserRow): Promise<void> {
    const now = this.clock();
    const accepted = await this.db
      .update(tripInvitations)
      .set({ status: 'ACCEPTED', respondedAt: new Date(now) })
      .where(
        and(
          eq(tripInvitations.tripId, trip.id),
          eq(tripInvitations.inviteeUserId, user.id),
          eq(tripInvitations.status, 'PENDING'),
          gt(tripInvitations.expiresAt, new Date(now)),
        ),
      )
      .returning();
    for (const invitation of accepted) {
      await this.notifications.markInvitationRead(user.id, invitation.id);
      await this.tellInviter(trip, invitation, 'INVITE_ACCEPTED', user);
    }
  }

  async pendingFor(tripId: string, inviteeIds: string[]): Promise<Map<string, string>> {
    if (inviteeIds.length === 0) return new Map();
    const rows = await this.db
      .select({ id: tripInvitations.id, inviteeUserId: tripInvitations.inviteeUserId })
      .from(tripInvitations)
      .where(
        and(
          eq(tripInvitations.tripId, tripId),
          eq(tripInvitations.status, 'PENDING'),
          gt(tripInvitations.expiresAt, new Date(this.clock())),
          inArray(tripInvitations.inviteeUserId, inviteeIds),
        ),
      );
    return new Map(rows.map((row) => [row.inviteeUserId, row.id]));
  }

  private async ownInvitation(invitationId: string, userId: string): Promise<InvitationWithTrip> {
    const [row] = await this.db
      .select({ invitation: tripInvitations, trip: trips })
      .from(tripInvitations)
      .innerJoin(trips, eq(trips.id, tripInvitations.tripId))
      .where(and(eq(tripInvitations.id, invitationId), eq(tripInvitations.inviteeUserId, userId)));
    if (!row) throw new NotFoundError('This invite does not exist');
    return row;
  }

  private async reactivate(tx: Db, member: MemberRow): Promise<MemberRow> {
    const [updated] = await tx
      .update(members)
      .set({ exitedAt: null, version: member.version + 1 })
      .where(eq(members.id, member.id))
      .returning();
    return updated ?? member;
  }

  private join(tx: Db, trip: TripRow, user: UserRow, invitation: InvitationRow): Promise<MemberRow> {
    return this.members.insert(
      trip,
      { userId: user.id, displayName: user.name, role: 'MEMBER', activeFrom: iso(invitation.activeFrom) },
      tx,
    );
  }

  private async tellInviter(
    trip: TripRow,
    invitation: InvitationRow,
    type: 'INVITE_ACCEPTED' | 'INVITE_DECLINED',
    invitee: Pick<UserRow, 'id' | 'name'>,
  ): Promise<void> {
    const inviter = invitation.inviterUserId;
    if (!inviter || inviter === invitee.id) return;
    const active = await this.notifications.audience(trip.id, { exclude: [invitee.id] });
    if (!active.includes(inviter)) return;
    await this.notifications.tripEvent(trip, [inviter], { type, actorName: invitee.name, invitationId: invitation.id });
  }

  private async expireStale(tripId: string, now: number): Promise<void> {
    await this.db
      .update(tripInvitations)
      .set({ status: 'EXPIRED' })
      .where(and(eq(tripInvitations.tripId, tripId), eq(tripInvitations.status, 'PENDING'), lte(tripInvitations.expiresAt, new Date(now))));
  }

  private async describe(rows: InvitationWithTrip[], now: number): Promise<InvitationDto[]> {
    if (rows.length === 0) return [];
    const tripIds = [...new Set(rows.map((row) => row.trip.id))];
    const inviterIds = [...new Set(rows.map((row) => row.invitation.inviterUserId).filter((id): id is string => id !== null))];
    const [counts, inviters] = await Promise.all([
      this.db
        .select({ tripId: members.tripId, total: count() })
        .from(members)
        .where(and(inArray(members.tripId, tripIds), isNull(members.exitedAt)))
        .groupBy(members.tripId),
      inviterIds.length > 0
        ? this.db.select({ id: users.id, username: users.username }).from(users).where(inArray(users.id, inviterIds))
        : Promise.resolve([]),
    ]);
    const memberCounts = new Map(counts.map((row) => [row.tripId, Number(row.total)]));
    const usernames = new Map(inviters.map((row) => [row.id, row.username]));
    return rows.map(({ invitation, trip }) => ({
      id: invitation.id,
      status: invitationStatusOf(invitation, now),
      trip: {
        id: trip.id,
        name: trip.name,
        originLabel: trip.originLabel,
        destinationLabel: trip.destinationLabel,
        startDate: trip.startDate,
        endDate: trip.endDate,
        currency: trip.currency,
        memberCount: memberCounts.get(trip.id) ?? 0,
      },
      inviter: {
        name: invitation.inviterName,
        username: invitation.inviterUserId ? (usernames.get(invitation.inviterUserId) ?? null) : null,
      },
      activeFrom: iso(invitation.activeFrom),
      createdAt: iso(invitation.createdAt),
      expiresAt: iso(invitation.expiresAt),
      respondedAt: invitation.respondedAt ? iso(invitation.respondedAt) : null,
    }));
  }

  private async emailInvitee(trip: TripRow, actor: MemberRow, target: UserRow): Promise<void> {
    if (!target.email) return;
    try {
      const content = tripInviteEmail({
        inviterName: actor.displayName,
        tripName: trip.name,
        originLabel: trip.originLabel,
        destinationLabel: trip.destinationLabel,
        dates: tripDatesPhrase(trip.startDate, trip.endDate),
        link: `${this.appUrl}/notifications`,
        mode: 'ACCOUNT',
      });
      await this.mailer.send({ to: target.email, ...content });
    } catch (error) {
      console.error('Invite email failed', error instanceof Error ? error.message : error);
    }
  }
}
