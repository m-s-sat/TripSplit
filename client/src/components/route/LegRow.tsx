'use client';

import { Plus } from 'lucide-react';
import { MODE_INFO, formatDuration, type TravelMode } from '@tripsplit/shared';
import { cn } from '@/lib/cn';
import { formatKm } from './format';
import { MODE_ICONS } from './modeIcons';
import type { SlotView } from './plan';
import { TravelModePicker } from './TravelModePicker';

interface LegRowProps {
  slot: SlotView;
  disabled: boolean;
  pending: boolean;
  onPick: (mode: TravelMode) => void;
  onAdd: () => void;
}

export function LegRow({ slot, disabled, pending, onPick, onAdd }: LegRowProps) {
  const Icon = MODE_ICONS[slot.mode];
  return (
    <div className={cn('my-2 rounded-2xl border border-dashed border-line px-3 py-2.5', pending && 'opacity-60')}>
      <div className="flex items-center gap-2">
        <span
          className="flex size-7 items-center justify-center rounded-full text-white"
          style={{ backgroundColor: MODE_INFO[slot.mode].color }}
        >
          <Icon className="size-3.5" aria-hidden />
        </span>
        <p className="min-w-0 flex-1 text-[13px] font-semibold text-ink-soft">
          {MODE_INFO[slot.mode].label}
          {slot.km !== null ? <span className="font-normal text-muted"> · {formatKm(slot.km)}</span> : null}
          {slot.minutes !== null ? <span className="font-normal text-muted"> · {formatDuration(slot.minutes)}</span> : null}
          {!slot.saved ? <span className="font-normal text-faint"> · suggested</span> : null}
        </p>
        {!disabled ? (
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[12px] font-semibold text-brand hover:bg-brand-soft"
          >
            <Plus className="size-3.5" aria-hidden /> Stop
          </button>
        ) : null}
      </div>
      {!disabled ? <TravelModePicker slot={slot} onPick={onPick} /> : null}
    </div>
  );
}
