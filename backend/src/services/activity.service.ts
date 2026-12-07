import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { ActivityType } from '@tripsplit/shared';
import type { Db } from '../db/client';
import { activity, trips } from '../db/schema';

export interface ActivityEntry {
  tripId: string;
  actorMemberId: string | null;
  type: ActivityType;
  message: string;
}

export class ActivityService {
  constructor(private readonly db: Db) {}

  async log(entry: ActivityEntry, db: Db = this.db): Promise<void> {
    await db.insert(activity).values({ id: randomUUID(), ...entry });
    await db.update(trips).set({ updatedAt: new Date() }).where(eq(trips.id, entry.tripId));
  }
}
