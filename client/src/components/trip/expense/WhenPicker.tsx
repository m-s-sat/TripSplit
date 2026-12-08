'use client';

import { useMemo } from 'react';
import type { TripDto } from '@tripsplit/shared';
import { ChoiceChips } from '@/components/ui/bits';
import { cn } from '@/lib/cn';
import { tripDays } from '@/lib/trip';
import { BRAND_COLOR, CHIP_ROW } from './options';

const INPUT_CLASS = 'h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm focus:border-brand focus:outline-none';

interface WhenPickerProps {
  trip: Pick<TripDto, 'startDate' | 'endDate' | 'timezone'>;
  date: string;
  time: string;
  onDateChange: (date: string) => void;
  onTimeChange: (time: string) => void;
}

export function WhenPicker({ trip, date, time, onDateChange, onTimeChange }: WhenPickerProps) {
  const days = useMemo(() => tripDays(trip), [trip]);
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-[13px] font-semibold text-ink-soft">When</legend>
      <ChoiceChips
        label="Trip day"
        value={date}
        onChange={onDateChange}
        className={cn(CHIP_ROW, 'sm:max-h-[124px] sm:overflow-x-hidden sm:overflow-y-auto')}
        options={days.map((d) => ({
          value: d.date,
          color: BRAND_COLOR,
          label: (
            <>
              {d.label}
              <span className="font-medium opacity-70">{d.isToday ? 'Today' : d.short}</span>
            </>
          ),
        }))}
      />
      <div className="mt-2 grid grid-cols-2 gap-2">
        <input
          type="date"
          aria-label="Date"
          value={date}
          onChange={(e) => e.target.value && onDateChange(e.target.value)}
          className={INPUT_CLASS}
        />
        <input type="time" aria-label="Time" value={time} onChange={(e) => onTimeChange(e.target.value)} className={INPUT_CLASS} />
      </div>
    </fieldset>
  );
}
