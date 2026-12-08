'use client';

import { MAX_SHARES, MIN_SHARES } from './draft';

interface ShareStepperProps {
  name: string;
  value: number;
  onChange: (shares: number) => void;
}

export function ShareStepper({ name, value, onChange }: ShareStepperProps) {
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label={`Fewer shares for ${name}`}
        onClick={() => onChange(Math.max(MIN_SHARES, value - 1))}
        className="size-7 rounded-lg bg-paper font-bold"
      >
        -
      </button>
      <span className="w-6 text-center text-sm font-bold">{value}</span>
      <button
        type="button"
        aria-label={`More shares for ${name}`}
        onClick={() => onChange(Math.min(MAX_SHARES, value + 1))}
        className="size-7 rounded-lg bg-paper font-bold"
      >
        +
      </button>
    </div>
  );
}
