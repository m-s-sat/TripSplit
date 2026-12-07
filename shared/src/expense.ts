import { ActivityIndex } from './eligibility';
import { splitByWeights, splitEqual, sumValues } from './split';
import { clampToWindow, type TripWindow } from './time';
import type { ExpenseCore } from './types';

export interface ResolvedExpense {
  shares: Record<string, number>;
  participantIds: string[];
  needsReview: boolean;
  reviewReason: string | null;
  valid: boolean;
}

export function resolveExpense(
  expense: ExpenseCore,
  memberIds: string[],
  activity: ActivityIndex,
  window?: TripWindow,
): ResolvedExpense {
  const instant = clampToWindow(Date.parse(expense.occurredAt), window);
  const known = new Set(memberIds);
  const rows = expense.participants.filter((p) => known.has(p.memberId));
  const forced = rows.filter((p) => p.kind === 'FORCED_IN').map((p) => p.memberId);
  const excluded = new Set(rows.filter((p) => p.kind === 'EXCLUDED').map((p) => p.memberId));
  const selected = rows.filter((p) => p.kind === 'SELECTED').map((p) => p.memberId);

  if (expense.splitType === 'EXACT') {
    const shares: Record<string, number> = {};
    for (const row of rows) {
      if (row.kind === 'EXCLUDED') continue;
      const value = row.exactMinor ?? 0;
      if (value > 0) shares[row.memberId] = (shares[row.memberId] ?? 0) + value;
    }
    const total = sumValues(shares);
    const inactive = Object.keys(shares).filter(
      (id) => !activity.isActive(id, instant) && !forced.includes(id),
    );
    const mismatch = total !== expense.amountMinor;
    return {
      shares: mismatch ? {} : shares,
      participantIds: Object.keys(shares),
      needsReview: mismatch || inactive.length > 0,
      reviewReason: mismatch
        ? 'Exact amounts do not add up to the total'
        : inactive.length > 0
          ? 'Someone in this split was not on the trip at that time'
          : null,
      valid: !mismatch && total > 0,
    };
  }

  let ids: string[];
  let dropped: string[] = [];
  if (expense.isFixed) {
    ids = [...selected, ...forced];
  } else if (expense.scope === 'ALL') {
    ids = [...activity.activeAt(memberIds, instant).filter((id) => !excluded.has(id)), ...forced];
  } else {
    const active = selected.filter((id) => activity.isActive(id, instant));
    dropped = selected.filter((id) => !active.includes(id));
    ids = [...active, ...forced];
  }
  ids = [...new Set(ids)];

  if (ids.length === 0) {
    return {
      shares: {},
      participantIds: [],
      needsReview: true,
      reviewReason: 'Nobody in this split was on the trip at that time',
      valid: false,
    };
  }

  let shares: Record<string, number>;
  if (expense.splitType === 'SHARES') {
    const weights: Record<string, number> = {};
    for (const id of ids) {
      const row = rows.find((p) => p.memberId === id && p.kind !== 'EXCLUDED');
      weights[id] = Math.max(1, Math.round(row?.weight ?? 1));
    }
    shares = splitByWeights(expense.amountMinor, weights, expense.id);
  } else {
    shares = splitEqual(expense.amountMinor, ids, expense.id);
  }

  return {
    shares,
    participantIds: ids,
    needsReview: dropped.length > 0,
    reviewReason: dropped.length > 0 ? 'Someone selected here was not on the trip at that time' : null,
    valid: true,
  };
}
