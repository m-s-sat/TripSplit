'use client';

import { SelectField, TextField } from '@/components/ui/Field';
import type { TripDay } from '@/lib/trip';

interface DayTimeFieldsProps {
  dayLabel: string;
  timeLabel: string;
  days: TripDay[];
  date: string;
  time: string;
  error?: string;
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
}

export function DayTimeFields({ dayLabel, timeLabel, days, date, time, error, onDateChange, onTimeChange }: DayTimeFieldsProps) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
      <SelectField label={dayLabel} value={date} onChange={(e) => onDateChange(e.target.value)} error={error}>
        <option value="">Not set</option>
        {days.map((d) => (
          <option key={d.date} value={d.date}>
            {d.label}, {d.short}
          </option>
        ))}
      </SelectField>
      <TextField
        label={timeLabel}
        type="time"
        value={time}
        onChange={(e) => onTimeChange(e.target.value)}
        disabled={!date}
        className="w-32"
      />
    </div>
  );
}
