import { describe, expect, it } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import type { InvitationDto, NotificationDto, NotificationPageDto } from '@tripsplit/shared';
import {
  applyNotificationEvent,
  applyNotificationSync,
  badgeText,
  bellLabel,
  flattenPages,
  invitedBy,
  inviteNote,
  isTripPath,
  markAllReadInPages,
  markReadInPages,
  notificationAge,
  notificationKeys,
  prependNotification,
  setInvitationStatus,
  unreadIds,
  type NotificationPages,
} from '@/lib/notifications';

const AT = '2026-12-10T10:00:00.000Z';
const READ_AT = '2026-12-10T11:00:00.000Z';

function note(id: string, overrides: Partial<NotificationDto> = {}): NotificationDto {
  return {
    id,
    type: 'EXPENSE_ADDED',
    tripId: 'trip-1',
    tripName: 'Goa Getaway',
    actorName: 'Aman',
    subject: 'Dinner',
    amountMinor: 120000,
    currency: 'INR',
    invitation: null,
    readAt: null,
    createdAt: AT,
    ...overrides,
  };
}

function invite(id: string, status: 'PENDING' | 'CANCELLED' = 'PENDING'): NotificationDto {
  return note(id, { type: 'TRIP_INVITE', subject: null, amountMinor: null, currency: null, invitation: { id: `inv-${id}`, status } });
}

function page(items: NotificationDto[], nextCursor: string | null = null, unread = 0): NotificationPageDto {
  return { items, nextCursor, unread };
}

function pages(...list: NotificationPageDto[]): NotificationPages {
  return { pages: list, pageParams: list.map((_, index) => (index === 0 ? undefined : `cursor-${index}`)) };
}

describe('badge and label', () => {
  it('hides the badge at zero and caps it at 99+', () => {
    expect(badgeText(0)).toBeNull();
    expect(badgeText(-2)).toBeNull();
    expect(badgeText(1)).toBe('1');
    expect(badgeText(99)).toBe('99');
    expect(badgeText(100)).toBe('99+');
  });

  it('reads the unread count out for screen readers', () => {
    expect(bellLabel(0)).toBe('Notifications');
    expect(bellLabel(3)).toBe('Notifications, 3 unread');
  });
});

describe('cached pages', () => {
  it('puts a new notification first and updates the unread count', () => {
    const data = pages(page([note('a')], 'c1', 1), page([note('b')]));
    const next = prependNotification(data, note('n'), 2);
    expect(next?.pages[0].items.map((item) => item.id)).toEqual(['n', 'a']);
    expect(next?.pages[0].unread).toBe(2);
    expect(next?.pages[1]).toBe(data.pages[1]);
  });

  it('skips duplicates and leaves missing caches alone', () => {
    const data = pages(page([note('a')]), page([note('b')]));
    expect(prependNotification(data, note('b'), 4)).toBe(data);
    expect(prependNotification(undefined, note('n'), 1)).toBeUndefined();
    const empty = pages();
    expect(prependNotification(empty, note('n'), 1)).toBe(empty);
  });

  it('marks chosen items read without touching the rest', () => {
    const data = pages(page([note('a'), note('b')]), page([note('c', { readAt: AT })]));
    const next = markReadInPages(data, ['b', 'c'], READ_AT);
    expect(flattenPages(next).map((item) => item.readAt)).toEqual([null, READ_AT, AT]);
    expect(next?.pages[1]).toBe(data.pages[1]);
    expect(markReadInPages(data, ['missing'], READ_AT)).toBe(data);
    expect(markReadInPages(undefined, ['a'], READ_AT)).toBeUndefined();
  });

  it('marks everything read', () => {
    const data = pages(page([note('a'), note('b', { readAt: AT })]));
    const next = markAllReadInPages(data, READ_AT);
    expect(flattenPages(next).map((item) => item.readAt)).toEqual([READ_AT, AT]);
    const settled = markAllReadInPages(next, READ_AT);
    expect(settled).toBe(next);
    expect(markAllReadInPages(undefined, READ_AT)).toBeUndefined();
  });

  it('updates the status of an invite in place', () => {
    const data = pages(page([invite('a'), note('b')]));
    const next = setInvitationStatus(data, 'inv-a', 'ACCEPTED');
    expect(flattenPages(next)[0].invitation?.status).toBe('ACCEPTED');
    expect(setInvitationStatus(next, 'inv-a', 'ACCEPTED')).toBe(next);
    expect(setInvitationStatus(data, 'inv-z', 'DECLINED')).toBe(data);
    expect(setInvitationStatus(undefined, 'inv-a', 'DECLINED')).toBeUndefined();
  });

  it('flattens pages without repeats and lists unread ids', () => {
    const data = pages(page([note('a'), note('b', { readAt: AT })]), page([note('a'), note('c')]));
    expect(flattenPages(data).map((item) => item.id)).toEqual(['a', 'b', 'c']);
    expect(flattenPages(undefined)).toEqual([]);
    expect(unreadIds(flattenPages(data))).toEqual(['a', 'c']);
  });
});

describe('realtime handling', () => {
  it('stores the new count, prepends the item and returns toast text', () => {
    const client = new QueryClient();
    client.setQueryData(notificationKeys.list('acc'), pages(page([note('a')], null, 1)));
    const toast = applyNotificationEvent(client, 'acc', { notification: note('n'), unread: 2 });
    expect(client.getQueryData(notificationKeys.unread('acc'))).toEqual({ unread: 2 });
    const list = client.getQueryData<NotificationPages>(notificationKeys.list('acc'));
    expect(flattenPages(list).map((item) => item.id)).toEqual(['n', 'a']);
    expect(toast).toEqual({
      message: 'Aman added Dinner (₹1,200) to Goa Getaway and split it with you',
      href: '/t/trip-1/expenses',
    });
  });

  it('refreshes my invites when an invite arrives', () => {
    const client = new QueryClient();
    client.setQueryData<InvitationDto[]>(notificationKeys.myInvitations('acc'), []);
    const toast = applyNotificationEvent(client, 'acc', { notification: invite('i'), unread: 1 });
    expect(client.getQueryState(notificationKeys.myInvitations('acc'))?.isInvalidated).toBe(true);
    expect(toast).toEqual({ message: 'Aman invited you to Goa Getaway', href: null });
  });

  it('leaves my invites alone for other notifications', () => {
    const client = new QueryClient();
    client.setQueryData<InvitationDto[]>(notificationKeys.myInvitations('acc'), []);
    applyNotificationEvent(client, 'acc', { notification: note('n'), unread: 1 });
    expect(client.getQueryState(notificationKeys.myInvitations('acc'))?.isInvalidated).toBe(false);
  });

  it('syncs the count and refreshes the list and invites every time', () => {
    const client = new QueryClient();
    client.setQueryData(notificationKeys.unread('acc'), { unread: 3 });
    client.setQueryData(notificationKeys.list('acc'), pages(page([invite('a')], null, 3)));
    client.setQueryData<InvitationDto[]>(notificationKeys.myInvitations('acc'), []);
    applyNotificationSync(client, 'acc', { unread: 3 });
    expect(client.getQueryData(notificationKeys.unread('acc'))).toEqual({ unread: 3 });
    expect(client.getQueryState(notificationKeys.list('acc'))?.isInvalidated).toBe(true);
    expect(client.getQueryState(notificationKeys.myInvitations('acc'))?.isInvalidated).toBe(true);
    applyNotificationSync(client, 'acc', { unread: 0 });
    expect(client.getQueryData(notificationKeys.unread('acc'))).toEqual({ unread: 0 });
  });
});

describe('display helpers', () => {
  it('matches a trip page and its sections only', () => {
    expect(isTripPath('/t/trip-1', 'trip-1')).toBe(true);
    expect(isTripPath('/t/trip-1/people', 'trip-1')).toBe(true);
    expect(isTripPath('/t/trip-10', 'trip-1')).toBe(false);
    expect(isTripPath('/', 'trip-1')).toBe(false);
  });

  it('describes settled invites and hides the note for open ones', () => {
    expect(inviteNote(invite('a'))).toBeNull();
    expect(inviteNote(invite('a', 'CANCELLED'))).toBe('Cancelled by the sender');
    expect(inviteNote(note('n', { type: 'TRIP_INVITE', invitation: null }))).toBe('This invite is no longer available');
    expect(inviteNote(note('n'))).toBeNull();
  });

  it('names who sent an invite', () => {
    expect(invitedBy({ inviter: { name: 'Aman', username: 'aman' } })).toBe('Aman (@aman) invited you');
    expect(invitedBy({ inviter: { name: 'Aman', username: null } })).toBe('Aman invited you');
  });

  it('words how long ago something happened', () => {
    const now = Date.parse(AT);
    expect(notificationAge(AT, now)).toBe('just now');
    expect(notificationAge(AT, now + 5 * 60_000)).toBe('5 minutes ago');
    expect(notificationAge(AT, now + 3 * 3_600_000)).toBe('3 hours ago');
    expect(notificationAge(AT, now + 24 * 3_600_000)).toBe('yesterday');
    expect(notificationAge(AT, now + 10 * 24 * 3_600_000)).toBe('10 Dec');
    expect(notificationAge(AT, now - 1000)).toBe('just now');
  });
});
