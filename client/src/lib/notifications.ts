import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import {
  describeNotification,
  type InvitationDto,
  invitationStatusLabel,
  isActionableInvite,
  notificationHref,
  type InvitationStatus,
  type NotificationDto,
  type NotificationEvent,
  type NotificationPageDto,
  type NotificationSyncEvent,
  type UnreadCountDto,
} from '@tripsplit/shared';

export const BADGE_LIMIT = 99;

export type NotificationPages = InfiniteData<NotificationPageDto, string | undefined>;

export const notificationKeys = {
  all: ['notifications'] as const,
  list: (accountId: string) => ['notifications', 'list', accountId] as const,
  unread: (accountId: string) => ['notifications', 'unread', accountId] as const,
  invitations: ['invitations'] as const,
  myInvitations: (accountId: string) => ['invitations', accountId] as const,
};

export function badgeText(unread: number): string | null {
  if (unread <= 0) return null;
  return unread > BADGE_LIMIT ? `${BADGE_LIMIT}+` : String(unread);
}

export function bellLabel(unread: number): string {
  return unread > 0 ? `Notifications, ${unread} unread` : 'Notifications';
}

function mapItems(data: NotificationPages, change: (item: NotificationDto) => NotificationDto): NotificationPages {
  let changed = false;
  const pages = data.pages.map((page) => {
    let pageChanged = false;
    const items = page.items.map((item) => {
      const next = change(item);
      if (next !== item) pageChanged = true;
      return next;
    });
    if (!pageChanged) return page;
    changed = true;
    return { ...page, items };
  });
  return changed ? { ...data, pages } : data;
}

export function prependNotification(
  data: NotificationPages | undefined,
  notification: NotificationDto,
  unread: number,
): NotificationPages | undefined {
  if (!data || data.pages.length === 0) return data;
  if (data.pages.some((page) => page.items.some((item) => item.id === notification.id))) return data;
  const [first, ...rest] = data.pages;
  return { ...data, pages: [{ ...first, items: [notification, ...first.items], unread }, ...rest] };
}

export function markReadInPages(data: NotificationPages | undefined, ids: readonly string[], at: string): NotificationPages | undefined {
  if (!data) return data;
  const wanted = new Set(ids);
  return mapItems(data, (item) => (wanted.has(item.id) && item.readAt === null ? { ...item, readAt: at } : item));
}

export function markAllReadInPages(data: NotificationPages | undefined, at: string): NotificationPages | undefined {
  if (!data) return data;
  return mapItems(data, (item) => (item.readAt === null ? { ...item, readAt: at } : item));
}

export function setInvitationStatus(
  data: NotificationPages | undefined,
  invitationId: string,
  status: InvitationStatus,
): NotificationPages | undefined {
  if (!data) return data;
  return mapItems(data, (item) =>
    item.invitation && item.invitation.id === invitationId && item.invitation.status !== status
      ? { ...item, invitation: { ...item.invitation, status } }
      : item,
  );
}

export function flattenPages(data: NotificationPages | undefined): NotificationDto[] {
  if (!data) return [];
  const seen = new Set<string>();
  const items: NotificationDto[] = [];
  for (const page of data.pages) {
    for (const item of page.items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      items.push(item);
    }
  }
  return items;
}

export function unreadIds(items: readonly NotificationDto[]): string[] {
  return items.filter((item) => item.readAt === null).map((item) => item.id);
}

export interface NotificationToast {
  message: string;
  href: string | null;
}

export function applyNotificationEvent(client: QueryClient, accountId: string, event: NotificationEvent): NotificationToast {
  const unread: UnreadCountDto = { unread: event.unread };
  client.setQueryData(notificationKeys.unread(accountId), unread);
  client.setQueryData<NotificationPages>(notificationKeys.list(accountId), (data) =>
    prependNotification(data, event.notification, event.unread),
  );
  if (event.notification.type === 'TRIP_INVITE') {
    void client.invalidateQueries({ queryKey: notificationKeys.myInvitations(accountId) });
  }
  return { message: describeNotification(event.notification), href: notificationHref(event.notification) };
}

export function applyNotificationSync(client: QueryClient, accountId: string, event: NotificationSyncEvent): void {
  client.setQueryData<UnreadCountDto>(notificationKeys.unread(accountId), { unread: event.unread });
  void client.invalidateQueries({ queryKey: notificationKeys.list(accountId) });
  void client.invalidateQueries({ queryKey: notificationKeys.myInvitations(accountId) });
}

export function invitedBy(invitation: Pick<InvitationDto, 'inviter'>): string {
  const { name, username } = invitation.inviter;
  return username ? `${name} (@${username}) invited you` : `${name} invited you`;
}

export function inviteNote(notification: NotificationDto): string | null {
  if (notification.type !== 'TRIP_INVITE' || isActionableInvite(notification)) return null;
  return notification.invitation ? invitationStatusLabel(notification.invitation.status) : 'This invite is no longer available';
}

export function isTripPath(pathname: string, tripId: string): boolean {
  const base = `/t/${tripId}`;
  return pathname === base || pathname.startsWith(`${base}/`);
}

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
const shortDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

export function notificationAge(iso: string, now: number): string {
  const elapsed = Math.max(0, now - Date.parse(iso));
  if (elapsed < MINUTE) return 'just now';
  if (elapsed < HOUR) return relative.format(-Math.floor(elapsed / MINUTE), 'minute');
  if (elapsed < DAY) return relative.format(-Math.floor(elapsed / HOUR), 'hour');
  if (elapsed < WEEK) return relative.format(-Math.floor(elapsed / DAY), 'day');
  return shortDate.format(new Date(iso));
}
