'use client';

import { MODE_INFO, TRAVEL_MODES, type TravelMode } from '@tripsplit/shared';
import { moveRadioFocus, rovingTabIndex } from '@/components/ui/bits';
import { cn } from '@/lib/cn';
import { MODE_ICONS } from './modeIcons';
import type { SlotView } from './plan';

interface TravelModePickerProps {
  slot: SlotView;
  onPick: (mode: TravelMode) => void;
}

export function TravelModePicker({ slot, onPick }: TravelModePickerProps) {
  return (
    <div
      className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto"
      role="radiogroup"
      aria-label={`How you travel from ${slot.from.name} to ${slot.to.name}`}
    >
      {TRAVEL_MODES.map((mode, index) => {
        const ModeIcon = MODE_ICONS[mode];
        const active = slot.saved && slot.mode === mode;
        return (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={rovingTabIndex(active, index, slot.saved)}
            onKeyDown={(event) => moveRadioFocus(event, false)}
            aria-label={MODE_INFO[mode].label}
            title={MODE_INFO[mode].label}
            onClick={() => onPick(mode)}
            className={cn(
              'flex h-8 min-w-10 items-center justify-center rounded-full border px-2.5 transition',
              active ? 'border-transparent text-white' : 'border-line bg-white text-muted hover:text-ink',
            )}
            style={active ? { backgroundColor: MODE_INFO[mode].color } : undefined}
          >
            <ModeIcon className="size-4" aria-hidden />
          </button>
        );
      })}
    </div>
  );
}
