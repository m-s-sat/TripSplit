import { DisjointSet } from './dsu';
import { compareIds } from './hash';
import type { PlannedTransfer } from './types';

export const EXACT_LIMIT = 18;

export interface SettlementResult {
  transfers: PlannedTransfer[];
  components: number;
  exact: boolean;
}

function popcount(value: number): number {
  let x = value;
  let count = 0;
  while (x) {
    x &= x - 1;
    count += 1;
  }
  return count;
}

interface Balance {
  id: string;
  value: number;
}

function byMagnitude(a: Balance, b: Balance): number {
  return b.value - a.value || compareIds(a.id, b.id);
}

export function greedySettle(nets: Record<string, number>): PlannedTransfer[] {
  const creditors: Balance[] = [];
  const debtors: Balance[] = [];
  for (const [id, value] of Object.entries(nets)) {
    if (value > 0) creditors.push({ id, value });
    if (value < 0) debtors.push({ id, value: -value });
  }
  const transfers: PlannedTransfer[] = [];
  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort(byMagnitude);
    debtors.sort(byMagnitude);
    const creditor = creditors[0];
    const debtor = debtors[0];
    const amount = Math.min(creditor.value, debtor.value);
    transfers.push({ fromMemberId: debtor.id, toMemberId: creditor.id, amountMinor: amount });
    creditor.value -= amount;
    debtor.value -= amount;
    if (creditor.value === 0) creditors.shift();
    if (debtor.value === 0) debtors.shift();
  }
  return transfers;
}

function eliminatePairs(nets: Record<string, number>, transfers: PlannedTransfer[]): void {
  const waiting = new Map<number, string[]>();
  const ids = Object.keys(nets).sort(compareIds);
  for (const id of ids) {
    const value = nets[id];
    if (value === 0) continue;
    const partners = waiting.get(-value);
    if (partners && partners.length > 0) {
      const partner = partners.shift() as string;
      if (value > 0) {
        transfers.push({ fromMemberId: partner, toMemberId: id, amountMinor: value });
      } else {
        transfers.push({ fromMemberId: id, toMemberId: partner, amountMinor: -value });
      }
      nets[id] = 0;
      nets[partner] = 0;
    } else {
      const list = waiting.get(value) ?? [];
      list.push(id);
      waiting.set(value, list);
    }
  }
}

function exactComponent(nets: Record<string, number>, ids: string[]): PlannedTransfer[] {
  const n = ids.length;
  const full = (1 << n) - 1;
  const sum = new Array<number>(full + 1).fill(0);
  const dp = new Array<number>(full + 1).fill(0);
  for (let mask = 1; mask <= full; mask++) {
    const low = 31 - Math.clz32(mask & -mask);
    sum[mask] = sum[mask ^ (1 << low)] + nets[ids[low]];
    let best = 0;
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) best = Math.max(best, dp[mask ^ (1 << i)]);
    }
    dp[mask] = best + (sum[mask] === 0 ? 1 : 0);
  }
  const transfers: PlannedTransfer[] = [];
  let mask = full;
  while (mask) {
    let pick = mask;
    let pickSize = Number.POSITIVE_INFINITY;
    for (let sub = mask; sub; sub = (sub - 1) & mask) {
      if (sum[sub] === 0 && dp[mask ^ sub] === dp[mask] - 1) {
        const size = popcount(sub);
        if (size < pickSize) {
          pickSize = size;
          pick = sub;
        }
      }
    }
    const group: Record<string, number> = {};
    ids.forEach((id, i) => {
      if (pick & (1 << i)) group[id] = nets[id];
    });
    transfers.push(...greedySettle(group));
    mask ^= pick;
  }
  return transfers;
}

export function simplifyDebts(
  netsInput: Record<string, number>,
  links: Array<[string, string]> = [],
): SettlementResult {
  const nets: Record<string, number> = {};
  for (const [id, value] of Object.entries(netsInput)) {
    if (!Number.isSafeInteger(value)) throw new Error('Balances must be integers in minor units');
    if (value !== 0) nets[id] = value;
  }
  const total = Object.values(nets).reduce((a, b) => a + b, 0);
  if (total !== 0) throw new Error('Balances must add up to zero');

  const dsu = new DisjointSet();
  for (const id of Object.keys(nets)) dsu.add(id);
  for (const [a, b] of links) {
    if (a in nets && b in nets) dsu.union(a, b);
  }
  let groups = dsu.groups().filter((g) => g.reduce((s, id) => s + nets[id], 0) === 0);
  const covered = groups.reduce((s, g) => s + g.length, 0);
  if (covered !== Object.keys(nets).length) groups = [Object.keys(nets)];

  const transfers: PlannedTransfer[] = [];
  let exact = true;
  const ordered = groups.map((g) => [...g].sort(compareIds)).sort((a, b) => compareIds(a[0], b[0]));
  for (const group of ordered) {
    const local: Record<string, number> = {};
    for (const id of group) local[id] = nets[id];
    eliminatePairs(local, transfers);
    const remaining = group.filter((id) => local[id] !== 0);
    if (remaining.length === 0) continue;
    if (remaining.length <= EXACT_LIMIT) {
      transfers.push(...exactComponent(local, remaining));
    } else {
      exact = false;
      const rest: Record<string, number> = {};
      for (const id of remaining) rest[id] = local[id];
      transfers.push(...greedySettle(rest));
    }
  }
  return { transfers, components: ordered.length, exact };
}
