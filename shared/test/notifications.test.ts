import { describe, expect, it } from 'vitest';
import {
  INVITATION_STATUSES,
  NOTIFICATION_TYPES,
  describeNotification,
  invitationStatusLabel,
  isActionableInvite,
  markNotificationsReadSchema,
  notificationHref,
  notificationPageSchema,
  sendInvitationSchema,
  type NotificationDto,
} from '../src';

function note(overrides: Partial<NotificationDto> = {}): NotificationDto {
  return {
    id: 'n1',
    type: 'MEMBER_JOINED',
    tripId: 'trip-1',
    tripName: 'Goa Getaway',
    actorName: 'Neha',
    subject: null,
    amountMinor: null,
    currency: null,
    invitation: null,
    readAt: null,
    createdAt: '2026-12-10T10:00:00.000Z',
    ...overrides,
  };
}

describe('notification text', () => {
  it('describes every notification type in plain words', () => {
    const money = { amountMinor: 45000, currency: 'INR' };
    const lines = {
      TRIP_INVITE: 'Neha invited you to Goa Getaway',
      INVITE_ACCEPTED: 'Neha accepted your invite to Goa Getaway',
      INVITE_DECLINED: 'Neha declined your invite to Goa Getaway',
      MEMBER_JOINED: 'Neha joined Goa Getaway',
      MEMBER_EXITED: 'Neha exited Goa Getaway',
      EXPENSE_ADDED: 'Neha added Dinner (₹450) to Goa Getaway and split it with you',
      PAYMENT_RECEIVED: 'Ravi paid you ₹450 in Goa Getaway',
      PAYMENT_SENT: 'Neha recorded your payment of ₹450 to Ravi in Goa Getaway',
      TRIP_CLOSED: 'Neha closed Goa Getaway and locked the balances',
      TRIP_REOPENED: 'Neha reopened Goa Getaway',
      TRIP_DELETED: 'Neha deleted Goa Getaway',
    } as const;
    for (const type of NOTIFICATION_TYPES) {
      const subject = type === 'EXPENSE_ADDED' ? 'Dinner' : 'Ravi';
      expect(describeNotification(note({ type, subject, ...money }))).toBe(lines[type]);
    }
  });

  it('falls back when names or amounts are missing', () => {
    expect(describeNotification(note({ type: 'TRIP_CLOSED', actorName: null }))).toBe('Someone closed Goa Getaway and locked the balances');
    expect(describeNotification(note({ type: 'EXPENSE_ADDED', subject: 'Taxi' }))).toBe(
      'Neha added Taxi to Goa Getaway and split it with you',
    );
  });

  it('labels every invitation status', () => {
    const labels = INVITATION_STATUSES.map(invitationStatusLabel);
    expect(labels).toEqual(['Waiting for a reply', 'Accepted', 'Declined', 'Cancelled by the sender', 'Expired']);
  });
});

describe('notification links', () => {
  it('points each notification at the most useful screen', () => {
    expect(notificationHref(note({ type: 'EXPENSE_ADDED' }))).toBe('/t/trip-1/expenses');
    expect(notificationHref(note({ type: 'PAYMENT_RECEIVED' }))).toBe('/t/trip-1/balances');
    expect(notificationHref(note({ type: 'PAYMENT_SENT' }))).toBe('/t/trip-1/balances');
    expect(notificationHref(note({ type: 'MEMBER_EXITED' }))).toBe('/t/trip-1/people');
    expect(notificationHref(note({ type: 'INVITE_ACCEPTED' }))).toBe('/t/trip-1/people');
    expect(notificationHref(note({ type: 'TRIP_CLOSED' }))).toBe('/t/trip-1');
    expect(notificationHref(note({ type: 'TRIP_DELETED' }))).toBeNull();
    expect(notificationHref(note({ type: 'TRIP_CLOSED', tripId: null }))).toBeNull();
  });

  it('only links an invite once it was accepted and only offers actions while it waits', () => {
    const waiting = note({ type: 'TRIP_INVITE', invitation: { id: 'i1', status: 'PENDING' } });
    expect(notificationHref(waiting)).toBeNull();
    expect(isActionableInvite(waiting)).toBe(true);
    const accepted = note({ type: 'TRIP_INVITE', invitation: { id: 'i1', status: 'ACCEPTED' } });
    expect(notificationHref(accepted)).toBe('/t/trip-1');
    expect(isActionableInvite(accepted)).toBe(false);
    expect(isActionableInvite(note({ type: 'TRIP_INVITE', invitation: null }))).toBe(false);
    expect(isActionableInvite(note({ type: 'MEMBER_JOINED', invitation: { id: 'i1', status: 'PENDING' } }))).toBe(false);
  });
});

describe('notification schemas', () => {
  it('checks invitations, pages and read requests', () => {
    expect(sendInvitationSchema.safeParse({ userId: 'u1', activeFrom: '2026-12-12T00:00:00.000Z' }).success).toBe(true);
    expect(sendInvitationSchema.safeParse({ userId: '', activeFrom: 'soon' }).success).toBe(false);
    expect(notificationPageSchema.parse({})).toEqual({});
    expect(notificationPageSchema.safeParse({ cursor: 'x'.repeat(121) }).success).toBe(false);
    expect(markNotificationsReadSchema.safeParse({ ids: [] }).success).toBe(false);
    expect(markNotificationsReadSchema.safeParse({ ids: Array.from({ length: 101 }, (_, i) => `n${i}`) }).success).toBe(false);
    expect(markNotificationsReadSchema.parse({ ids: ['n1'] })).toEqual({ ids: ['n1'] });
  });
});
