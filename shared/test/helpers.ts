import type { ExpenseCore, ParticipantInput } from '../src/types';

export const DAY = (n: number, hour = 12) => new Date(Date.UTC(2026, 11, 11 + n, hour - 6, 30)).toISOString();

let counter = 0;

export function expense(partial: Partial<ExpenseCore> & { amountMinor: number; paidByMemberId: string }): ExpenseCore {
  counter += 1;
  return {
    id: partial.id ?? `e${counter}`,
    occurredAt: partial.occurredAt ?? DAY(1),
    splitType: partial.splitType ?? 'EQUAL',
    scope: partial.scope ?? 'ALL',
    isFixed: partial.isFixed ?? false,
    participants: partial.participants ?? [],
    amountMinor: partial.amountMinor,
    paidByMemberId: partial.paidByMemberId,
  };
}

export function selected(...ids: string[]): ParticipantInput[] {
  return ids.map((memberId) => ({ memberId, kind: 'SELECTED' as const }));
}
