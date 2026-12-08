'use client';

import { moveRadioFocus, rovingTabIndex } from '@/components/ui/bits';
import { cn } from '@/lib/cn';
import type { SplitMode } from './draft';
import { MODE_OPTIONS } from './options';

interface SplitModeToggleProps {
  value: SplitMode;
  onChange: (mode: SplitMode) => void;
}

export function SplitModeToggle({ value, onChange }: SplitModeToggleProps) {
  return (
    <div className="grid grid-cols-2 rounded-2xl bg-ink/5 p-1" role="radiogroup" aria-label="Who shares this">
      {MODE_OPTIONS.map((option, index) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          tabIndex={rovingTabIndex(value === option.value, index, true)}
          onKeyDown={moveRadioFocus}
          onClick={() => onChange(option.value)}
          className={cn(
            'h-10 rounded-xl text-sm font-semibold transition',
            value === option.value ? 'bg-white text-ink shadow-sm' : 'text-muted',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
