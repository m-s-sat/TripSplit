import { formatMoney } from './money';

export const INVITATION_STATUSES = ['PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED', 'EXPIRED'] as const;
export type InvitationStatus = (typeof INVITATION_STATUSES)[number];

export const INVITATION_TTL_DAYS = 30;
export const REINVITE_AFTER_DECLINE_HOURS = 24;
export const PENDING_INVITES_PER_TRIP = 50;
export const NOTIFICATION_RETENTION_DAYS = 90;
export const NOTIFICATION_PAGE_SIZE = 20;

export interface InvitationPersonDto {
  name: string;
  username: string | null;
}

export interface InvitationTripDto {
  id: string;
  name: string;
  originLabel: string;
  destinationLabel: string;
  startDate: string;
  endDate: string;
  currency: string;
  memberCount: number;
}

export interface InvitationDto {
  id: string;
  status: InvitationStatus;
  trip: InvitationTripDto;
  inviter: InvitationPersonDto;
  activeFrom: string;
  createdAt: string;
  expiresAt: string;
  respondedAt: string | null;
}

export interface PendingInvitationDto {
  id: string;
  invitee: { id: string; name: string; username: string };
  invitedBy: string;
  activeFrom: string;
  createdAt: string;
  expiresAt: string;
  canCancel: boolean;
}

export const NOTIFICATION_TYPES = [
  'TRIP_INVITE',
  'INVITE_ACCEPTED',
  'INVITE_DECLINED',
  'MEMBER_JOINED',
  'MEMBER_EXITED',
  'EXPENSE_ADDED',
  'PAYMENT_RECEIVED',
  'PAYMENT_SENT',
  'TRIP_CLOSED',
  'TRIP_REOPENED',
  'TRIP_DELETED',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface NotificationInvitationDto {
  id: string;
  status: InvitationStatus;
}

export interface NotificationDto {
  id: string;
  type: NotificationType;
  tripId: string | null;
  tripName: string;
  actorName: string | null;
  subject: string | null;
  amountMinor: number | null;
  currency: string | null;
  invitation: NotificationInvitationDto | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPageDto {
  items: NotificationDto[];
  nextCursor: string | null;
  unread: number;
}

export interface UnreadCountDto {
  unread: number;
}

export interface NotificationEvent {
  notification: NotificationDto;
  unread: number;
}

export interface NotificationSyncEvent {
  unread: number;
}

function amountOf(notification: NotificationDto): string {
  if (notification.amountMinor === null || notification.currency === null) return '';
  return formatMoney(notification.amountMinor, notification.currency);
}

export function describeNotification(notification: NotificationDto): string {
  const actor = notification.actorName ?? 'Someone';
  const trip = notification.tripName;
  const subject = notification.subject ?? 'someone';
  const amount = amountOf(notification);
  switch (notification.type) {
    case 'TRIP_INVITE':
      return `${actor} invited you to ${trip}`;
    case 'INVITE_ACCEPTED':
      return `${actor} accepted your invite to ${trip}`;
    case 'INVITE_DECLINED':
      return `${actor} declined your invite to ${trip}`;
    case 'MEMBER_JOINED':
      return `${actor} joined ${trip}`;
    case 'MEMBER_EXITED':
      return `${actor} exited ${trip}`;
    case 'EXPENSE_ADDED':
      return `${actor} added ${subject}${amount ? ` (${amount})` : ''} to ${trip} and split it with you`;
    case 'PAYMENT_RECEIVED':
      return `${subject} paid you ${amount} in ${trip}`;
    case 'PAYMENT_SENT':
      return `${actor} recorded your payment of ${amount} to ${subject} in ${trip}`;
    case 'TRIP_CLOSED':
      return `${actor} closed ${trip} and locked the balances`;
    case 'TRIP_REOPENED':
      return `${actor} reopened ${trip}`;
    case 'TRIP_DELETED':
      return `${actor} deleted ${trip}`;
  }
}

export function isActionableInvite(notification: NotificationDto): boolean {
  return notification.type === 'TRIP_INVITE' && notification.invitation?.status === 'PENDING';
}

export function notificationHref(notification: NotificationDto): string | null {
  if (notification.type === 'TRIP_INVITE')
    return notification.invitation?.status === 'ACCEPTED' && notification.tripId ? `/t/${notification.tripId}` : null;
  if (notification.type === 'TRIP_DELETED' || notification.tripId === null) return null;
  if (notification.type === 'EXPENSE_ADDED') return `/t/${notification.tripId}/expenses`;
  if (notification.type === 'PAYMENT_RECEIVED' || notification.type === 'PAYMENT_SENT') return `/t/${notification.tripId}/balances`;
  if (notification.type === 'MEMBER_JOINED' || notification.type === 'MEMBER_EXITED' || notification.type === 'INVITE_ACCEPTED') {
    return `/t/${notification.tripId}/people`;
  }
  return `/t/${notification.tripId}`;
}

export function invitationStatusLabel(status: InvitationStatus): string {
  switch (status) {
    case 'PENDING':
      return 'Waiting for a reply';
    case 'ACCEPTED':
      return 'Accepted';
    case 'DECLINED':
      return 'Declined';
    case 'CANCELLED':
      return 'Cancelled by the sender';
    case 'EXPIRED':
      return 'Expired';
  }
}
