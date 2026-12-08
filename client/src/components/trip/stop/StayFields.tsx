'use client';

import { useId } from 'react';
import { TextField } from '@/components/ui/Field';
import { cn } from '@/lib/cn';
import { formatStay, isStayEmpty } from './stay';

interface StayFieldsProps {
  hours: string;
  minutes: string;
  onHoursChange: (value: string) => void;
  onMinutesChange: (value: string) => void;
  error?: string;
  fallback: number | null;
}

export function StayFields({ hours, minutes, onHoursChange, onMinutesChange, error, fallback }: StayFieldsProps) {
  const noteId = useId();
  const empty = isStayEmpty(hours, minutes);
  const note =
    error ??
    (empty && fallback !== null
      ? `Leave empty to use the time between arriving and leaving (${formatStay(fallback)})`
      : 'Optional. How long you spend here.');
  const numberProps = {
    type: 'number',
    inputMode: 'numeric' as const,
    min: 0,
    step: 1,
    placeholder: '0',
    className: error ? 'border-owes' : undefined,
    'aria-describedby': noteId,
    'aria-invalid': error ? true : undefined,
  };
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-[13px] font-semibold text-ink-soft">Duration of stay</legend>
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Hours" value={hours} onChange={(e) => onHoursChange(e.target.value)} {...numberProps} />
        <TextField label="Minutes" value={minutes} onChange={(e) => onMinutesChange(e.target.value)} {...numberProps} />
      </div>
      <p id={noteId} className={cn('mt-1.5 text-[13px]', error ? 'font-medium text-owes' : 'text-muted')}>
        {note}
      </p>
    </fieldset>
  );
}
