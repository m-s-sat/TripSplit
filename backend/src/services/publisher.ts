import type { TripSnapshot } from '@tripsplit/shared';
import type { RealtimeHub } from '../realtime/hub';
import type { SnapshotService } from './snapshot.service';
import type { TripChange } from './types';

export class TripChangePublisher {
  constructor(
    private readonly hub: RealtimeHub,
    private readonly snapshots: SnapshotService,
  ) {}

  notify(change: TripChange): void {
    this.hub.notify(change);
  }

  async publish(change: TripChange): Promise<TripSnapshot> {
    this.notify(change);
    return this.snapshots.snapshot(change.tripId, change.actorMemberId);
  }

  current(tripId: string, memberId: string): Promise<TripSnapshot> {
    return this.snapshots.snapshot(tripId, memberId);
  }
}
