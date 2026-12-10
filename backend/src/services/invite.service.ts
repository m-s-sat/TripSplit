import { and, eq, sql } from 'drizzle-orm';
import type { EmailInviteDto, JoinPreviewDto, JoinResultDto, JoinTripInput } from '@tripsplit/shared';
import { ConflictError, NotFoundError, TooManyRequestsError, TripLockedError } from '../core/errors';
import type { Db } from '../db/client';
import { isUniqueViolation } from '../db/errors';
import { members, trips, users, type TripRow, type UserRow } from '../db/schema';
import type { Mailer } from '../infra/mail/mailer';
import { tripInviteEmail } from '../infra/mail/templates';
import type { KeyValueStore } from '../infra/store/key-value-store';
import { JoinCode } from '../utils/join-code';
import { dayPhrase, tripDatesPhrase } from '../utils/phrases';
import type { AccessService } from './access.service';
import type { ActivityService } from './activity.service';
import type { ExitedMembersGuard } from './exit-guard';
import { INVITES_PER_DAY, INVITE_COOLDOWN_SECONDS, dailyInviteKey } from './invite-limits';
import type { InvitationService } from './invitation.service';
import type { MemberService } from './member.service';
import type { NotificationService } from './notification.service';
import type { TripChange } from './types';

export { INVITES_PER_DAY, INVITE_COOLDOWN_SECONDS } from './invite-limits';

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
    private readonly store: KeyValueStore,
    private readonly mailer: Mailer,
    private readonly appUrl: string,
    private readonly notifications: NotificationService,
    private readonly invitations: InvitationService,
    private readonly guard: ExitedMembersGuard,
  ) {}

  async inviteByEmail(tripId: string, userId: string, email: string): Promise<EmailInviteDto> {
    const { trip, member } = await this.access.editableMembership(tripId, userId);
    const [account] = await this.db.select({ username: users.username }).from(users).where(eq(users.email, email));
    if (account) {
      throw new ConflictError(
        account.username
          ? `That email belongs to @${account.username}. Invite them from search instead.`
          : 'That email already has an account. Invite them from search instead.',
      );
    }

    const cooldownKey = `invite:${trip.id}:${email}`;
    if (!(await this.store.set(cooldownKey, userId, { ttlSeconds: INVITE_COOLDOWN_SECONDS, onlyIfAbsent: true }))) {
      const minutes = Math.max(1, Math.ceil((await this.store.ttl(cooldownKey)) / 60));
      throw new TooManyRequestsError(
        `This email was invited a moment ago. You can send another invite in ${minutes} minute${minutes === 1 ? '' : 's'}.`,
      );
    }
    const dailyKey = dailyInviteKey(userId);
    if ((await this.store.incr(dailyKey, 24 * 3600)) > INVITES_PER_DAY) {
      await this.store.del(cooldownKey);
      throw new TooManyRequestsError(
        `You can send up to ${INVITES_PER_DAY} invite emails a day. Try again tomorrow or share the invite link.`,
      );
    }

    const link = `${this.appUrl}/j/${trip.joinCode}?email=${encodeURIComponent(email)}`;
    const content = tripInviteEmail({
      inviterName: member.displayName,
      tripName: trip.name,
      originLabel: trip.originLabel,
      destinationLabel: trip.destinationLabel,
      dates: tripDatesPhrase(trip.startDate, trip.endDate),
      link,
    });
    try {
      await this.mailer.send({ to: email, ...content });
    } catch (error) {
      await this.store.del(cooldownKey);
      throw error;
    }
    return { email, resendInSeconds: INVITE_COOLDOWN_SECONDS };
  }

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
    const [existing] = await this.db
      .select()
      .from(members)
      .where(and(eq(members.tripId, trip.id), eq(members.userId, userId)));
    if (existing && existing.exitedAt === null) return { result: { tripId: trip.id, memberId: existing.id }, change: null };
    if (existing) {
      await this.db
        .update(members)
        .set({ exitedAt: null, version: sql`${members.version} + 1` })
        .where(eq(members.id, existing.id));
      return this.joined(trip, user, existing.id, `${existing.displayName} came back to the trip`);
    }
    if (trip.status === 'CLOSED') throw new TripLockedError();

    if (input.claimMemberId) {
      const [claimed] = await this.db
        .update(members)
        .set({ userId, version: sql`${members.version} + 1` })
        .where(and(eq(members.id, input.claimMemberId), eq(members.tripId, trip.id), sql`${members.userId} is null`))
        .returning();
      if (!claimed) throw new ConflictError('Someone already claimed that name. Pick another or join as yourself.');
      return this.joined(trip, user, claimed.id, `${claimed.displayName} joined and linked their account`);
    }

    try {
      const member = await this.guard.run(this.db, trip.id, 'JOIN', (tx) =>
        this.members.insert(trip, { userId, displayName: input.name ?? user.name, role: 'MEMBER', activeFrom: input.activeFrom }, tx),
      );
      return this.joined(trip, user, member.id, `${member.displayName} joined from ${dayPhrase(input.activeFrom, trip)}`);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.memberOf(trip.id, userId);
      if (!raced) throw error;
      return { result: { tripId: trip.id, memberId: raced }, change: null };
    }
  }

  private async joined(trip: TripRow, user: UserRow, memberId: string, message: string): Promise<JoinOutcome> {
    await this.activity.log({ tripId: trip.id, actorMemberId: memberId, type: 'MEMBER_JOINED', message });
    await this.invitations.settleForJoin(trip, user);
    const admins = await this.notifications.audience(trip.id, { exclude: [user.id], adminsOnly: true });
    await this.notifications.tripEvent(trip, admins, { type: 'MEMBER_JOINED', actorName: user.name });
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
