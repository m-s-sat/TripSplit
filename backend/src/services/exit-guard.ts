import { and, eq, isNotNull } from 'drizzle-orm';
import { ConflictError } from '../core/errors';
import type { Db } from '../db/client';
import { members } from '../db/schema';
import type { SnapshotService } from './snapshot.service';

export const GUARD_REASONS = ['EXPENSE', 'PAYMENT', 'MEMBERS', 'JOIN', 'INVITE'] as const;
export type GuardReason = (typeof GUARD_REASONS)[number];

export interface ExitedBalances {
  tripId: string;
  nets: Map<string, number>;
  names: Map<string, string>;
}

function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? 'Someone';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export function exitedChangeMessage(reason: GuardReason, names: string[]): string {
  const who = listNames(names);
  const owes = names.length > 1 ? 'owe' : 'owes';
  switch (reason) {
    case 'EXPENSE':
      return `${who} already exited the trip settled. Leave them out of this expense.`;
    case 'PAYMENT':
      return `${who} already exited the trip settled, so payments can no longer involve them.`;
    case 'MEMBERS':
      return `This would change what ${who} ${owes}, but they already exited the trip settled. Pick other dates.`;
    case 'JOIN':
      return `Joining from this day would change what ${who} ${owes}, and they already exited the trip settled. Pick a later day.`;
    case 'INVITE':
      return `Joining from the day in this invite would change what ${who} ${owes}, and they already exited the trip settled. Ask for an invite from a later day.`;
  }
}

export class ExitedMembersGuard {
  constructor(private readonly snapshots: SnapshotService) {}

  async before(db: Db, tripId: string): Promise<ExitedBalances | null> {
    const exited = await db
      .select({ id: members.id, name: members.displayName })
      .from(members)
      .where(and(eq(members.tripId, tripId), isNotNull(members.exitedAt)));
    if (exited.length === 0) return null;
    const { ledger } = await this.snapshots.balances(tripId, db);
    return {
      tripId,
      nets: new Map(exited.map((row) => [row.id, ledger.members[row.id]?.net ?? 0])),
      names: new Map(exited.map((row) => [row.id, row.name])),
    };
  }

  async after(db: Db, snapshot: ExitedBalances | null, reason: GuardReason): Promise<void> {
    if (!snapshot) return;
    const { ledger } = await this.snapshots.balances(snapshot.tripId, db);
    const moved: string[] = [];
    for (const [memberId, net] of snapshot.nets) {
      if ((ledger.members[memberId]?.net ?? 0) !== net) moved.push(snapshot.names.get(memberId) ?? 'Someone');
    }
    if (moved.length > 0) throw new ConflictError(exitedChangeMessage(reason, moved));
  }

  async run<T>(db: Db, tripId: string, reason: GuardReason, write: (tx: Db) => Promise<T>): Promise<T> {
    return db.transaction(async (tx) => {
      const snapshot = await this.before(tx, tripId);
      const result = await write(tx);
      await this.after(tx, snapshot, reason);
      return result;
    });
  }
}
