'use client';

import { useId } from 'react';
import type { MemberDto } from '@tripsplit/shared';
import { Avatar, ChoiceChips } from '@/components/ui/bits';
import { CHIP_ROW } from './options';

const CHIP_AVATAR_SIZE = 20;

interface PaidByPickerProps {
  value: string;
  members: MemberDto[];
  meId: string;
  onChange: (memberId: string) => void;
}

export function PaidByPicker({ value, members, meId, onChange }: PaidByPickerProps) {
  const labelId = useId();
  return (
    <div className="min-w-0">
      <p id={labelId} className="mb-2 text-[13px] font-semibold text-ink-soft">
        Paid by
      </p>
      <ChoiceChips
        labelledBy={labelId}
        value={value}
        onChange={onChange}
        className={CHIP_ROW}
        options={members.map((m) => ({
          value: m.id,
          color: m.color,
          label: (
            <>
              <Avatar name={m.displayName} color={m.color} size={CHIP_AVATAR_SIZE} />
              {m.id === meId ? 'You' : m.displayName}
            </>
          ),
        }))}
      />
    </div>
  );
}
