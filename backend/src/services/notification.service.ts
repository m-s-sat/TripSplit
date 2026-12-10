import { randomUUID } from 'node:crypto';
import { and, count, desc, eq, inArray, isNotNull, isNull, lt, ne, or } from 'drizzle-orm';
import {
  NOTIFICATION_PAGE_SIZE,
  NOTIFICATION_RETENTION_DAYS,
  type InvitationStatus,
  type NotificationDto,
  type NotificationPageDto,
  type NotificationType,
  type UnreadCountDto,
} from '@tripsplit/shared';
import { BadRequestError } from '../core/errors';
import type { Db } from '../db/client';
import { members, notifications, tripInvitations, type InvitationRow, type NotificationRow, type TripRow } from '../db/schema';
import type { Clock } from '../infra/clock';
import { iso } from '../mappers/dto';
import type { NotificationSink } from './types';

export interface NotificationDraft {
  userId: string;
  type: NotificationType;
  tripId: string | null;
  tripName: string;
  actorName: string | null;
  subject?: string | null;
  amountMinor?: number | null;
  currency?: string | null;
  invitationId?: string | null;
}

export type TripEventDetails = Omit<NotificationDraft, 'userId' | 'tripId' | 'tripName'>;

export interface AudienceOptions {
  exclude?: ReadonlyArray<string | null>;
  adminsOnly?: boolean;
}

interface Cursor {
  at: Date;
  id: string;
}

const DAY_MS = 24 * 3600 * 1000;

export function invitationStatusOf(row: Pick<InvitationRow, 'status' | 'expiresAt'>, now: number): InvitationStatus {
  return row.status === 'PENDING' && row.expiresAt.getTime() <= now ? 'EXPIRED' : row.status;
}

export class NotificationService {
  constructor(
    private readonly db: Db,
    private readonly sink: NotificationSink,
    private readonly clock: Clock,
  ) {}

  static encodeCursor(row: Pick<NotificationRow, 'createdAt' | 'id'>): string {
    return `${row.createdAt.getTime()}.${row.id}`;
  }

  static decodeCursor(value: string): Cursor {
    const dot = value.indexOf('.');
    const ms = Number(value.slice(0, dot));
    const id = value.slice(dot + 1);
    if (dot <= 0 || !Number.isSafeInteger(ms) || ms < 0 || id.length === 0 || id.length > 64) {
      throw new BadRequestError('That page link is not valid. Reload the notifications.');
    }
    return { at: new Date(ms), id };
  }

  async audience(tripId: string, options: AudienceOptions = {}): Promise<string[]> {
    const rows = await this.db
      .select({ userId: members.userId, role: members.role })
      .from(members)
      .where(and(eq(members.tripId, tripId), isNotNull(members.userId), isNull(members.exitedAt)));
    const excluded = new Set(options.exclude ?? []);
    const ids = rows
      .filter((row) => !options.adminsOnly || row.role === 'ADMIN')
      .map((row) => row.userId)
      .filter((id): id is string => id !== null && !excluded.has(id));
    return [...new Set(ids)];
  }

  async deliver(drafts: NotificationDraft[]): Promise<void> {
    if (drafts.length === 0) return;
    const now = this.clock();
    const rows = await this.db
      .insert(notifications)
      .values(
        drafts.map((draft) => ({
          id: randomUUID(),
          userId: draft.userId,
          type: draft.type,
          tripId: draft.tripId,
          tripName: draft.tripName,
          actorName: draft.actorName,
          subject: draft.subject ?? null,
          amountMinor: draft.amountMinor ?? null,
          currency: draft.currency ?? null,
          invitationId: draft.invitationId ?? null,
          createdAt: new Date(now),
        })),
      )
      .returning();
    const statuses = await this.invitationStatuses(rows, now);
    const unread = new Map<string, number>();
    for (const row of rows) {
      const known = unread.get(row.userId);
      const total = known ?? (await this.unreadCount(row.userId));
      unread.set(row.userId, total);
      this.sink.pushNotification(row.userId, { notification: this.toDto(row, statuses), unread: total });
    }
  }

  async deliverSafely(drafts: NotificationDraft[]): Promise<void> {
    try {
      await this.deliver(drafts);
    } catch (error) {
      console.error('Notification delivery failed', error);
    }
  }

  async tripEvent(
    trip: Pick<TripRow, 'id' | 'name' | 'isDemo'>,
    recipients: readonly string[],
    details: TripEventDetails,
    options: { detached?: boolean } = {},
  ): Promise<void> {
    if (trip.isDemo || recipients.length === 0) return;
    await this.deliverSafely(
      recipients.map((userId) => ({ ...details, userId, tripId: options.detached ? null : trip.id, tripName: trip.name })),
    );
  }

  async page(userId: string, cursor: string | undefined): Promise<NotificationPageDto> {
    const after = cursor ? NotificationService.decodeCursor(cursor) : null;
    const rows = await this.db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, userId),
          after
            ? or(lt(notifications.createdAt, after.at), and(eq(notifications.createdAt, after.at), lt(notifications.id, after.id)))
            : undefined,
        ),
      )
      .orderBy(desc(notifications.createdAt), desc(notifications.id))
      .limit(NOTIFICATION_PAGE_SIZE + 1);
    const items = rows.slice(0, NOTIFICATION_PAGE_SIZE);
    const statuses = await this.invitationStatuses(items, this.clock());
    const last = items[items.length - 1];
    return {
      items: items.map((row) => this.toDto(row, statuses)),
      nextCursor: rows.length > NOTIFICATION_PAGE_SIZE && last ? NotificationService.encodeCursor(last) : null,
      unread: await this.unreadCount(userId),
    };
  }

  async unread(userId: string): Promise<UnreadCountDto> {
    return { unread: await this.unreadCount(userId) };
  }

  async markRead(userId: string, ids: string[]): Promise<UnreadCountDto> {
    await this.db
      .update(notifications)
      .set({ readAt: new Date(this.clock()) })
      .where(and(eq(notifications.userId, userId), inArray(notifications.id, ids), isNull(notifications.readAt)));
    return this.sync(userId);
  }

  async markAllRead(userId: string): Promise<UnreadCountDto> {
    await this.db
      .update(notifications)
      .set({ readAt: new Date(this.clock()) })
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
    return this.sync(userId);
  }

  async markInvitationRead(userId: string, invitationId: string): Promise<void> {
    await this.db
      .update(notifications)
      .set({ readAt: new Date(this.clock()) })
      .where(and(eq(notifications.userId, userId), eq(notifications.invitationId, invitationId), isNull(notifications.readAt)));
    await this.sync(userId);
  }

  async sweep(now: number = this.clock()): Promise<number> {
    const cutoff = new Date(now - NOTIFICATION_RETENTION_DAYS * DAY_MS);
    const removed = await this.db.delete(notifications).where(lt(notifications.createdAt, cutoff)).returning({ id: notifications.id });
    await this.db
      .delete(tripInvitations)
      .where(
        and(lt(tripInvitations.createdAt, cutoff), or(ne(tripInvitations.status, 'PENDING'), lt(tripInvitations.expiresAt, new Date(now)))),
      );
    return removed.length;
  }

  private async sync(userId: string): Promise<UnreadCountDto> {
    const unread = await this.unreadCount(userId);
    this.sink.syncNotifications(userId, { unread });
    return { unread };
  }

  private async unreadCount(userId: string): Promise<number> {
    const [row] = await this.db
      .select({ total: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
    return Number(row?.total ?? 0);
  }

  private async invitationStatuses(rows: NotificationRow[], now: number): Promise<Map<string, InvitationStatus>> {
    const ids = [...new Set(rows.map((row) => row.invitationId).filter((id): id is string => id !== null))];
    if (ids.length === 0) return new Map();
    const found = await this.db
      .select({ id: tripInvitations.id, status: tripInvitations.status, expiresAt: tripInvitations.expiresAt })
      .from(tripInvitations)
      .where(inArray(tripInvitations.id, ids));
    return new Map(found.map((row) => [row.id, invitationStatusOf(row, now)]));
  }

  private toDto(row: NotificationRow, statuses: Map<string, InvitationStatus>): NotificationDto {
    const status = row.invitationId ? statuses.get(row.invitationId) : undefined;
    return {
      id: row.id,
      type: row.type,
      tripId: row.tripId,
      tripName: row.tripName,
      actorName: row.actorName,
      subject: row.subject,
      amountMinor: row.amountMinor,
      currency: row.currency,
      invitation: row.invitationId && status ? { id: row.invitationId, status } : null,
      readAt: row.readAt ? iso(row.readAt) : null,
      createdAt: iso(row.createdAt),
    };
  }
}
