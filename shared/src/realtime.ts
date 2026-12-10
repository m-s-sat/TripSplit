import type { NotificationEvent, NotificationSyncEvent } from './notifications';

export const ACTIVITY_TYPES = [
  'TRIP_CREATED',
  'TRIP_UPDATED',
  'TRIP_CLOSED',
  'TRIP_REOPENED',
  'MEMBER_JOINED',
  'MEMBER_ADDED',
  'MEMBER_UPDATED',
  'MEMBER_LEFT',
  'MEMBER_REJOINED',
  'STOP_ADDED',
  'STOP_UPDATED',
  'STOP_MOVED',
  'STOP_REMOVED',
  'ROUTE_REORDERED',
  'LEG_UPDATED',
  'EXPENSE_ADDED',
  'EXPENSE_UPDATED',
  'EXPENSE_DELETED',
  'EXPENSE_RESTORED',
  'TRANSFER_RECORDED',
  'TRANSFER_DELETED',
  'MEMBER_INVITED',
  'INVITE_CANCELLED',
  'INVITE_DECLINED',
  'MEMBER_EXITED',
] as const;

export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export interface TripChangedEvent {
  tripId: string;
  type: ActivityType;
  actorMemberId: string | null;
  at: string;
}

export interface PresenceEvent {
  tripId: string;
  memberIds: string[];
}

export interface WatchAck {
  ok: boolean;
  error?: string;
}

export const SESSION_REVOKE_REASONS = ['SIGNED_IN_ELSEWHERE', 'SIGNED_OUT', 'PASSWORD_CHANGED'] as const;
export type SessionRevokeReason = (typeof SESSION_REVOKE_REASONS)[number];

export interface SessionRevokedEvent {
  reason: SessionRevokeReason;
  at: string;
}

export const ACCOUNT_TRIP_CHANGES = ['ADDED', 'DELETED', 'EXITED'] as const;
export type AccountTripChange = (typeof ACCOUNT_TRIP_CHANGES)[number];

export interface AccountTripEvent {
  tripId: string;
  tripName: string;
  change: AccountTripChange;
  byName: string | null;
}

export interface ServerToClientEvents {
  'trip:changed': (event: TripChangedEvent) => void;
  presence: (event: PresenceEvent) => void;
  'session:revoked': (event: SessionRevokedEvent) => void;
  'account:trip': (event: AccountTripEvent) => void;
  'notification:new': (event: NotificationEvent) => void;
  'notification:sync': (event: NotificationSyncEvent) => void;
}

export interface ClientToServerEvents {
  'trip:watch': (tripId: string, ack: (result: WatchAck) => void) => void;
  'trip:unwatch': (tripId: string) => void;
}
