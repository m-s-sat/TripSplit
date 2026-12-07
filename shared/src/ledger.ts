import { ActivityIndex, type PeriodLike } from './eligibility';
import { resolveExpense, type ResolvedExpense } from './expense';
import { compareIds } from './hash';
import { simplifyDebts } from './settle';
import type { TripWindow } from './time';
import type { ExpenseCore, MemberLedger, PlannedTransfer, TransferCore } from './types';

export interface LedgerInput {
  memberIds: string[];
  periods: PeriodLike[];
  expenses: ExpenseCore[];
  transfers: TransferCore[];
  window?: TripWindow;
}

export interface Ledger {
  resolved: Map<string, ResolvedExpense>;
  members: Record<string, MemberLedger>;
  totalMinor: number;
  plan: PlannedTransfer[];
  links: Array<[string, string]>;
  exact: boolean;
}

function emptyLedger(): MemberLedger {
  return { paid: 0, consumed: 0, sent: 0, received: 0, net: 0 };
}

export function computeLedger(input: LedgerInput): Ledger {
  const activity = new ActivityIndex(input.periods);
  const members: Record<string, MemberLedger> = {};
  for (const id of input.memberIds) members[id] = emptyLedger();
  const resolved = new Map<string, ResolvedExpense>();
  const links: Array<[string, string]> = [];
  let totalMinor = 0;

  for (const expense of input.expenses) {
    const result = resolveExpense(expense, input.memberIds, activity, input.window);
    resolved.set(expense.id, result);
    if (!result.valid || !members[expense.paidByMemberId]) continue;
    totalMinor += expense.amountMinor;
    members[expense.paidByMemberId].paid += expense.amountMinor;
    for (const [memberId, share] of Object.entries(result.shares)) {
      if (!members[memberId]) continue;
      members[memberId].consumed += share;
      if (memberId !== expense.paidByMemberId) links.push([expense.paidByMemberId, memberId]);
    }
  }

  for (const transfer of input.transfers) {
    if (!members[transfer.fromMemberId] || !members[transfer.toMemberId]) continue;
    members[transfer.fromMemberId].sent += transfer.amountMinor;
    members[transfer.toMemberId].received += transfer.amountMinor;
    links.push([transfer.fromMemberId, transfer.toMemberId]);
  }

  const nets: Record<string, number> = {};
  for (const [id, entry] of Object.entries(members)) {
    entry.net = entry.paid - entry.consumed + entry.sent - entry.received;
    nets[id] = entry.net;
  }
  const settlement = simplifyDebts(nets, links);
  return { resolved, members, totalMinor, plan: settlement.transfers, links, exact: settlement.exact };
}

export interface BalanceTimeline {
  times: number[];
  snapshots: Array<Record<string, number>>;
  memberIds: string[];
}

export function buildTimeline(input: LedgerInput, resolved?: Map<string, ResolvedExpense>): BalanceTimeline {
  const activity = new ActivityIndex(input.periods);
  type Event = { at: number; id: string; apply: (nets: Record<string, number>) => void };
  const events: Event[] = [];
  for (const expense of input.expenses) {
    const result = resolved?.get(expense.id) ?? resolveExpense(expense, input.memberIds, activity, input.window);
    if (!result.valid) continue;
    events.push({
      at: Date.parse(expense.occurredAt),
      id: expense.id,
      apply: (nets) => {
        if (expense.paidByMemberId in nets) nets[expense.paidByMemberId] += expense.amountMinor;
        for (const [memberId, share] of Object.entries(result.shares)) {
          if (memberId in nets) nets[memberId] -= share;
        }
      },
    });
  }
  for (const transfer of input.transfers) {
    events.push({
      at: Date.parse(transfer.paidAt),
      id: transfer.id,
      apply: (nets) => {
        if (transfer.fromMemberId in nets) nets[transfer.fromMemberId] += transfer.amountMinor;
        if (transfer.toMemberId in nets) nets[transfer.toMemberId] -= transfer.amountMinor;
      },
    });
  }
  events.sort((a, b) => a.at - b.at || compareIds(a.id, b.id));
  const running: Record<string, number> = {};
  for (const id of input.memberIds) running[id] = 0;
  const times: number[] = [];
  const snapshots: Array<Record<string, number>> = [];
  for (const event of events) {
    event.apply(running);
    times.push(event.at);
    snapshots.push({ ...running });
  }
  return { times, snapshots, memberIds: input.memberIds };
}

export function balancesAt(timeline: BalanceTimeline, instant: number): Record<string, number> {
  let lo = 0;
  let hi = timeline.times.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (timeline.times[mid] <= instant) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (found >= 0) return { ...timeline.snapshots[found] };
  const zero: Record<string, number> = {};
  for (const id of timeline.memberIds) zero[id] = 0;
  return zero;
}

export function countPairwiseDebts(
  expenses: ExpenseCore[],
  resolved: Map<string, ResolvedExpense>,
): number {
  const pairs = new Map<string, number>();
  for (const expense of expenses) {
    const result = resolved.get(expense.id);
    if (!result || !result.valid) continue;
    for (const [memberId, share] of Object.entries(result.shares)) {
      if (memberId === expense.paidByMemberId || share === 0) continue;
      const [a, b] = [memberId, expense.paidByMemberId].sort(compareIds);
      const signed = memberId === a ? share : -share;
      pairs.set(`${a}|${b}`, (pairs.get(`${a}|${b}`) ?? 0) + signed);
    }
  }
  return [...pairs.values()].filter((v) => v !== 0).length;
}
