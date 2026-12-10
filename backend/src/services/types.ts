import type { AccountTripEvent, ActivityType } from '@tripsplit/shared';

export interface TripChange {
  tripId: string;
  actorMemberId: string;
  type: ActivityType;
}

export interface AccountNotice {
  userId: string;
  event: AccountTripEvent;
}
