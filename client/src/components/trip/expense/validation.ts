import { formatMoney, type ExpenseCore, type ResolvedExpense } from '@tripsplit/shared';
import type { ExpenseDraft } from './draft';

const NOBODY_INCLUDED = 'Nobody is included in this split';

interface ProblemInput {
  draft: ExpenseDraft;
  core: ExpenseCore;
  resolved: ResolvedExpense | null;
  currency: string;
}

function exactSumOf(draft: ExpenseDraft, core: ExpenseCore): number {
  if (draft.splitType !== 'EXACT' || draft.mode !== 'CUSTOM') return 0;
  return core.participants.reduce((sum, p) => sum + (p.exactMinor ?? 0), 0);
}

export function draftProblems({ draft, core, resolved, currency }: ProblemInput): string[] {
  const { amountMinor } = core;
  const exactSum = exactSumOf(draft, core);
  const problems: string[] = [];
  if (amountMinor <= 0) problems.push('Enter an amount');
  if (draft.title.trim().length === 0) problems.push('Add what it was for');
  if (draft.mode === 'CUSTOM' && draft.selected.length === 0) problems.push('Pick at least one person');
  if (draft.mode === 'CUSTOM' && draft.splitType === 'EXACT' && exactSum !== amountMinor) {
    problems.push(`Amounts add up to ${formatMoney(exactSum, currency)}, not ${formatMoney(amountMinor, currency)}`);
  }
  if (resolved && !resolved.valid && problems.length === 0) problems.push(resolved.reviewReason ?? NOBODY_INCLUDED);
  return problems;
}
