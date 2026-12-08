'use client';

import { AlertTriangle } from 'lucide-react';
import { formatMoney, type MemberDto } from '@tripsplit/shared';
import { Avatar } from '@/components/ui/bits';
import { cn } from '@/lib/cn';
import { DEFAULT_SHARES, cleanAmountInput, type DraftSetter, type ExpenseDraft } from './draft';
import type { ParticipantState } from './participation';
import { ShareStepper } from './ShareStepper';

const ROW_AVATAR_SIZE = 30;

interface ParticipantRowProps {
  member: MemberDto;
  label: string;
  state: ParticipantState;
  draft: ExpenseDraft;
  set: DraftSetter;
  isAdmin: boolean;
  currency: string;
  showShare: boolean;
  adminNoteId: string;
  onToggle: () => void;
  onToggleForced: () => void;
}

export function ParticipantRow({
  member,
  label,
  state,
  draft,
  set,
  isAdmin,
  currency,
  showShare,
  adminNoteId,
  onToggle,
  onToggleForced,
}: ParticipantRowProps) {
  const { share, activeThen, inCustom, forced, checked, readOnly, included, reason } = state;
  const customised = draft.mode === 'CUSTOM' && inCustom;
  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      <input
        type="checkbox"
        aria-label={`Include ${member.displayName}`}
        checked={checked}
        disabled={readOnly}
        aria-describedby={readOnly ? adminNoteId : undefined}
        onChange={onToggle}
        className="size-5 accent-[var(--color-brand)]"
      />
      <Avatar name={member.displayName} color={member.color} size={ROW_AVATAR_SIZE} dimmed={!included} />
      <div className="min-w-0 flex-1">
        <p className={cn('truncate text-[14px] font-semibold', !included && 'text-muted')}>{label}</p>
        {!included ? (
          <p className="truncate text-[12px] text-faint">{reason}</p>
        ) : !activeThen ? (
          <p className="flex items-center gap-1 text-[12px] text-saffron">
            <AlertTriangle className="size-3" aria-hidden /> Included though not there yet
          </p>
        ) : null}
        {isAdmin && customised && !activeThen && !draft.isFixed ? (
          <button type="button" onClick={onToggleForced} className="mt-0.5 text-[12px] font-semibold text-brand">
            {forced ? 'Only if they were there' : 'Include anyway'}
          </button>
        ) : null}
      </div>
      {customised && draft.splitType === 'SHARES' ? (
        <ShareStepper
          name={member.displayName}
          value={draft.weights[member.id] ?? DEFAULT_SHARES}
          onChange={(shares) => set('weights', { ...draft.weights, [member.id]: shares })}
        />
      ) : null}
      {customised && draft.splitType === 'EXACT' ? (
        <input
          inputMode="decimal"
          aria-label={`Amount for ${member.displayName}`}
          value={draft.exacts[member.id] ?? ''}
          onChange={(e) => set('exacts', { ...draft.exacts, [member.id]: cleanAmountInput(e.target.value) })}
          placeholder="0"
          className="h-9 w-24 rounded-lg border border-line px-2 text-right text-sm font-semibold focus:border-brand focus:outline-none"
        />
      ) : (
        <span className={cn('text-sm font-bold tabular-nums', !included && 'text-faint')}>
          {showShare ? formatMoney(included ? (share ?? 0) : 0, currency) : null}
        </span>
      )}
    </li>
  );
}
