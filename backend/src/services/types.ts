import type { ActivityType } from '@tripsplit/shared';

export interface TripChange {
  tripId: string;
  actorMemberId: string;
  type: ActivityType;
}
