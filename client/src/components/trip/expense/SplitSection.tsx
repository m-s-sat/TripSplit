'use client';

import { useId } from 'react';
import type { MemberDto } from '@tripsplit/shared';
import { ChoiceChips } from '@/components/ui/bits';
import { SPLIT_OPTIONS } from './options';
import { ParticipantRow } from './ParticipantRow';
import { SplitModeToggle } from './SplitModeToggle';
import type { ExpenseDraftState } from './useExpenseDraft';

interface SplitSectionProps {
  form: ExpenseDraftState;
  members: MemberDto[];
  meId: string;
  isAdmin: boolean;
  currency: string;
}

interface FixedBookingToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function FixedBookingToggle({ checked, onChange }: FixedBookingToggleProps) {
  return (
    <label className="mt-3 flex items-start gap-2.5 text-[13px] text-muted">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 size-4 accent-[var(--color-brand)]"
      />
      <span>
        <span className="font-semibold text-ink">Booked for exactly these people.</span> Ignore join and leave dates, for things like a
        hotel booked in advance.
      </span>
    </label>
  );
}

export function SplitSection({ form, members, meId, isAdmin, currency }: SplitSectionProps) {
  const adminNoteId = useId();
  const { draft, set, resolved, showAdminNote, participantOf, toggleIncluded, toggleForced } = form;
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-[13px] font-semibold text-ink-soft">Split between</legend>
      <SplitModeToggle value={draft.mode} onChange={(mode) => set('mode', mode)} />
      {draft.mode === 'CUSTOM' ? (
        <ChoiceChips
          label="How to split"
          value={draft.splitType}
          options={SPLIT_OPTIONS}
          onChange={(splitType) => set('splitType', splitType)}
          className="mt-3 flex flex-wrap gap-2"
        />
      ) : (
        <p className="mt-2 text-[13px] text-muted">
          Shared by whoever was on the trip at that time. Late joiners and people who left are not charged.
        </p>
      )}

      <ul className="mt-3 divide-y divide-line overflow-hidden rounded-[20px] bg-white shadow-[var(--shadow-card)]">
        {members.map((m) => {
          const state = participantOf(m);
          return (
            <ParticipantRow
              key={m.id}
              member={m}
              label={m.id === meId ? 'You' : m.displayName}
              state={state}
              draft={draft}
              set={set}
              isAdmin={isAdmin}
              currency={currency}
              showShare={resolved !== null}
              adminNoteId={adminNoteId}
              onToggle={() => toggleIncluded(m.id, state.activeThen)}
              onToggleForced={() => toggleForced(m.id)}
            />
          );
        })}
      </ul>
      {showAdminNote ? (
        <p id={adminNoteId} className="mt-2 px-1 text-[12px] text-muted">
          Only a trip admin can include people outside their dates.
        </p>
      ) : null}
      {draft.mode === 'CUSTOM' ? <FixedBookingToggle checked={draft.isFixed} onChange={(isFixed) => set('isFixed', isFixed)} /> : null}
    </fieldset>
  );
}
