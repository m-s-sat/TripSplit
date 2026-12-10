import type { TripSnapshot } from '@tripsplit/shared';
import type { RealtimeHub } from '../realtime/hub';
import type { SnapshotService } from './snapshot.service';
import type { AccountNotice, TripChange, TripSignal } from './types';

export class TripChangePublisher {
  constructor(
    private readonly hub: RealtimeHub,
    private readonly snapshots: SnapshotService,
  ) {}

  notify(change: TripChange): void {
    this.hub.notify(change);
  }

  signal(event: TripSignal): void {
    this.hub.notify(event);
  }

  leaveTrip(userId: string, tripId: string): Promise<void> {
    return this.hub.removeFromTrip(userId, tripId);
  }

  notifyAccounts(notices: AccountNotice[]): void {
    for (const notice of notices) this.hub.notifyUser(notice.userId, notice.event);
  }

  async publish(change: TripChange): Promise<TripSnapshot> {
    this.notify(change);
    return this.snapshots.snapshot(change.tripId, change.actorMemberId);
  }

  current(tripId: string, memberId: string): Promise<TripSnapshot> {
    return this.snapshots.snapshot(tripId, memberId);
  }
}
