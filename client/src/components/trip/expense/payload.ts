import {
  ActivityIndex,
  parseAmountToMinor,
  type CreateExpenseInput,
  type ExpenseCore,
  type MemberDto,
  type ParticipantInput,
} from '@tripsplit/shared';
import { DEFAULT_SHARES, type ExpenseDraft } from './draft';

export type ExpenseBody = Omit<CreateExpenseInput, 'id'>;

interface CoreValues {
  amountMinor: number;
  occurredAt: string;
  participants: ParticipantInput[];
}

export function participantsOf(draft: ExpenseDraft, decimals: number): ParticipantInput[] {
  if (draft.mode === 'ALL') {
    return [
      ...draft.excluded.map((memberId) => ({ memberId, kind: 'EXCLUDED' as const })),
      ...draft.forced.filter((id) => !draft.excluded.includes(id)).map((memberId) => ({ memberId, kind: 'FORCED_IN' as const })),
    ];
  }
  return draft.selected.map((memberId) => ({
    memberId,
    kind: draft.forced.includes(memberId) ? ('FORCED_IN' as const) : ('SELECTED' as const),
    weight: draft.splitType === 'SHARES' ? (draft.weights[memberId] ?? DEFAULT_SHARES) : null,
    exactMinor: draft.splitType === 'EXACT' ? (parseAmountToMinor(draft.exacts[memberId] ?? '', decimals) ?? 0) : null,
  }));
}

export function expenseCoreOf(draft: ExpenseDraft, { amountMinor, occurredAt, participants }: CoreValues): ExpenseCore {
  return {
    id: draft.clientId,
    amountMinor,
    occurredAt,
    paidByMemberId: draft.paidBy,
    splitType: draft.mode === 'ALL' ? 'EQUAL' : draft.splitType,
    scope: draft.mode,
    isFixed: draft.mode === 'CUSTOM' && draft.isFixed,
    participants,
  };
}

export function expenseBodyOf(draft: ExpenseDraft, core: ExpenseCore): ExpenseBody {
  return {
    title: draft.title.trim(),
    amountMinor: core.amountMinor,
    category: draft.category,
    occurredAt: core.occurredAt,
    paidByMemberId: draft.paidBy,
    splitType: core.splitType,
    scope: core.scope,
    isFixed: core.isFixed,
    stopId: draft.stopId || null,
    notes: draft.notes.trim(),
    participants: core.participants,
  };
}

export function activityIndexOf(members: MemberDto[]): ActivityIndex {
  return new ActivityIndex(
    members.flatMap((m) => m.periods.map((p) => ({ memberId: m.id, activeFrom: p.activeFrom, activeUntil: p.activeUntil }))),
  );
}
