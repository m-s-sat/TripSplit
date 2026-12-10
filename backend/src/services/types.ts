import type { AccountTripEvent, ActivityType, NotificationEvent, NotificationSyncEvent } from '@tripsplit/shared';

export interface TripChange {
  tripId: string;
  actorMemberId: string;
  type: ActivityType;
}

export interface TripSignal {
  tripId: string;
  actorMemberId: string | null;
  type: ActivityType;
}

export interface NotificationSink {
  pushNotification(userId: string, event: NotificationEvent): void;
  syncNotifications(userId: string, event: NotificationSyncEvent): void;
}

export interface AccountNotice {
  userId: string;
  event: AccountTripEvent;
}
