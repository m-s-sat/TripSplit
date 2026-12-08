'use client';

import { useState } from 'react';
import type { StopDto } from '@tripsplit/shared';
import { SelectField, TextAreaField } from '@/components/ui/Field';

const NOTE_MAX_LENGTH = 500;

interface ExtraDetailsProps {
  initiallyOpen: boolean;
  stops: StopDto[];
  stopId: string;
  notes: string;
  onStopChange: (stopId: string) => void;
  onNotesChange: (notes: string) => void;
}

export function ExtraDetails({ initiallyOpen, stops, stopId, notes, onStopChange, onNotesChange }: ExtraDetailsProps) {
  const [showMore, setShowMore] = useState(initiallyOpen);
  return (
    <div>
      <button
        type="button"
        className="text-[13px] font-semibold text-brand"
        onClick={() => setShowMore((v) => !v)}
        aria-expanded={showMore}
      >
        {showMore ? 'Hide extra details' : 'Add stop or note'}
      </button>
      {showMore ? (
        <div className="mt-3 grid gap-3">
          <SelectField label="Stop on the route" value={stopId} onChange={(e) => onStopChange(e.target.value)}>
            <option value="">Not linked to a stop</option>
            {stops.map((stop) => (
              <option key={stop.id} value={stop.id}>
                {stop.name}
              </option>
            ))}
          </SelectField>
          <TextAreaField
            label="Note"
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            maxLength={NOTE_MAX_LENGTH}
            placeholder="Bill number, who booked it, anything useful"
          />
        </div>
      ) : null}
    </div>
  );
}
