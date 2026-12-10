'use client';

import { useMemo, useState } from 'react';
import {
  clampToWindow,
  currencyDecimals,
  parseAmountToMinor,
  resolveExpense,
  tripWindow,
  type ExpenseDto,
  type MemberDto,
  type ResolvedExpense,
} from '@tripsplit/shared';
import { isActiveAt } from '@/lib/trip';
import { useTripView } from '../TripContext';
import { initialDraft, occurredAtOf, toggleId, type DraftSetter, type ExpenseDraft } from './draft';
import { participantStateOf, type ParticipantState } from './participation';
import {
  activityIndexOf,
  expenseBodyOf,
  expenseCoreOf,
  participantsOf,
  pickableMembers,
  withExitedExcluded,
  type ExpenseBody,
} from './payload';
import { draftProblems } from './validation';

export interface ExpenseDraftState {
  draft: ExpenseDraft;
  set: DraftSetter;
  amountMinor: number;
  resolved: ResolvedExpense | null;
  problems: string[];
  showAdminNote: boolean;
  body: ExpenseBody;
  members: MemberDto[];
  participantOf: (member: MemberDto) => ParticipantState;
  toggleIncluded: (memberId: string, activeThen: boolean) => void;
  toggleForced: (memberId: string) => void;
}

export function useExpenseDraft(expense?: ExpenseDto): ExpenseDraftState {
  const view = useTripView();
  const { snapshot, isAdmin } = view;
  const { trip } = snapshot;
  const [draft, setDraft] = useState<ExpenseDraft>(() => initialDraft(view, expense));
  const decimals = currencyDecimals(trip.currency);
  const set = <K extends keyof ExpenseDraft>(key: K, value: ExpenseDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const amountMinor = parseAmountToMinor(draft.amount, decimals) ?? 0;
  const occurredAt = occurredAtOf(draft, trip.timezone);
  const span = useMemo(() => tripWindow(trip.startDate, trip.endDate, trip.timezone), [trip]);
  const instant = clampToWindow(Date.parse(occurredAt), span);
  const members = useMemo(() => pickableMembers(snapshot.members, expense), [snapshot.members, expense]);
  const drafted = participantsOf(draft, decimals);
  const participants = expense ? drafted : withExitedExcluded(drafted, snapshot.members);
  const core = expenseCoreOf(draft, { amountMinor, occurredAt, participants });

  const activity = useMemo(() => activityIndexOf(snapshot.members), [snapshot.members]);
  const resolved =
    amountMinor > 0
      ? resolveExpense(
          core,
          snapshot.members.map((m) => m.id),
          activity,
          span,
        )
      : null;
  const datesIgnored = draft.mode === 'CUSTOM' && draft.isFixed;
  const showAdminNote = !isAdmin && !datesIgnored && members.some((m) => !isActiveAt(m, instant));
  const problems = draftProblems({ draft, core, resolved, currency: trip.currency });

  const toggleIncluded = (memberId: string, activeThen: boolean) => {
    if (draft.mode === 'CUSTOM') set('selected', toggleId(draft.selected, memberId));
    else if (!activeThen && !draft.excluded.includes(memberId)) set('forced', toggleId(draft.forced, memberId));
    else set('excluded', toggleId(draft.excluded, memberId));
  };

  return {
    draft,
    set,
    amountMinor,
    resolved,
    problems,
    showAdminNote,
    body: expenseBodyOf(draft, core),
    members,
    participantOf: (member) => participantStateOf(member, { draft, instant, isAdmin, resolved, trip }),
    toggleIncluded,
    toggleForced: (memberId) => set('forced', toggleId(draft.forced, memberId)),
  };
}
