import { and, eq, lt } from 'drizzle-orm';
import { TRIP_RETENTION_DAYS, addDays, localDateOf } from '@tripsplit/shared';
import type { Db } from '../db/client';
import { trips } from '../db/schema';
import type { NotificationService } from './notification.service';

export class RetentionService {
  constructor(
    private readonly db: Db,
    private readonly notifications: NotificationService,
  ) {}

  static cutoff(now: number): string {
    return addDays(localDateOf(now, 'UTC'), -TRIP_RETENTION_DAYS);
  }

  async sweep(now: number = Date.now()): Promise<number> {
    const removed = await this.db
      .delete(trips)
      .where(and(eq(trips.isDemo, false), lt(trips.endDate, RetentionService.cutoff(now))))
      .returning({ id: trips.id });
    await this.notifications.sweep(now);
    return removed.length;
  }
}
