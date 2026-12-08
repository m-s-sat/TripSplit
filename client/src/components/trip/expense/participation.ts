import type { MemberDto, ResolvedExpense, TripDto } from '@tripsplit/shared';
import { isActiveAt, periodLabel } from '@/lib/trip';
import type { ExpenseDraft } from './draft';

export interface ParticipantState {
  share: number | undefined;
  activeThen: boolean;
  inCustom: boolean;
  forced: boolean;
  checked: boolean;
  readOnly: boolean;
  included: boolean;
  reason: string;
}

export interface ParticipationContext {
  draft: ExpenseDraft;
  instant: number;
  isAdmin: boolean;
  resolved: ResolvedExpense | null;
  trip: Pick<TripDto, 'startDate' | 'endDate' | 'timezone'>;
}

function exclusionReason(member: MemberDto, { draft, instant, trip }: ParticipationContext): string {
  if (draft.mode === 'ALL' && draft.excluded.includes(member.id)) return 'Left out of this one';
  if (draft.mode === 'CUSTOM' && !draft.selected.includes(member.id)) return 'Not in this split';
  if (!isActiveAt(member, instant)) return `Not on the trip then (${periodLabel(member, trip)})`;
  return 'Not included';
}

export function participantStateOf(member: MemberDto, context: ParticipationContext): ParticipantState {
  const { draft, instant, isAdmin, resolved } = context;
  const share = resolved?.shares[member.id];
  const activeThen = isActiveAt(member, instant);
  const inCustom = draft.selected.includes(member.id);
  const forced = draft.forced.includes(member.id);
  const inAll = !draft.excluded.includes(member.id) && (activeThen || forced);
  const readOnly = !activeThen && !isAdmin && (draft.mode === 'ALL' || (forced && !draft.isFixed));
  const eligible = draft.mode === 'ALL' ? inAll : inCustom && (activeThen || forced || draft.isFixed);
  const included = resolved ? share !== undefined : eligible;
  return {
    share,
    activeThen,
    inCustom,
    forced,
    checked: draft.mode === 'CUSTOM' ? inCustom : inAll,
    readOnly,
    included,
    reason: included ? '' : exclusionReason(member, context),
  };
}
