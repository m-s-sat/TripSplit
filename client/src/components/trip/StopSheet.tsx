'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { TextAreaField, TextField } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { searchPlaces, type Place } from '@/lib/places';
import { useTripMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { tripDays } from '@/lib/trip';
import { DayTimeFields } from './stop/DayTimeFields';
import {
  draftOf,
  instantOf,
  payloadOf,
  stopErrorsOf,
  type StopDraft,
  type StopErrors,
  type StopPayload,
  type StopTarget,
} from './stop/draft';
import { PlaceSuggestions } from './stop/PlaceSuggestions';
import { StayFields } from './stop/StayFields';
import { stayMinutesOf } from './stop/stay';
import { useTripView } from './TripContext';

export type { StopTarget } from './stop/draft';

const SUGGESTION_LIMIT = 5;
const BLUR_CLOSE_DELAY_MS = 120;

interface StopSheetProps {
  target: StopTarget | null;
  onClose: () => void;
}

interface StopFormProps {
  target: StopTarget;
  onDone: () => void;
}

export function StopSheet({ target, onClose }: StopSheetProps) {
  return (
    <Sheet
      open={target !== null}
      onClose={onClose}
      title={target?.stop ? `Edit ${target.stop.name}` : 'Add a stop'}
      description={target?.stop ? undefined : 'It goes into the route where you tapped.'}
    >
      {target ? (
        <StopForm key={target.stop?.id ?? `${target.afterStopId}-${target.beforeStopId}`} target={target} onDone={onClose} />
      ) : null}
    </Sheet>
  );
}

function StopForm({ target, onDone }: StopFormProps) {
  const { snapshot, tripId } = useTripView();
  const { trip } = snapshot;
  const days = useMemo(() => tripDays(trip), [trip]);
  const [draft, setDraft] = useState<StopDraft>(() => draftOf(target.stop, trip.timezone));
  const [errors, setErrors] = useState<StopErrors>({});
  const [focused, setFocused] = useState(false);
  const suggestions = useMemo(
    () => (focused ? searchPlaces(draft.name, SUGGESTION_LIMIT).filter((p) => p.name !== draft.name) : []),
    [draft.name, focused],
  );

  const save = useTripMutation(
    tripId,
    (payload: StopPayload) =>
      target.stop
        ? api.updateStop(tripId, target.stop.id, { ...payload, version: target.stop.version })
        : api.addStop(tripId, { ...payload, afterStopId: target.afterStopId, beforeStopId: target.beforeStopId }),
    { success: target.stop ? 'Stop updated' : 'Stop added' },
  );

  const set = <K extends keyof StopDraft>(key: K, value: StopDraft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const arriveAt = instantOf(draft.arriveDate, draft.arriveTime, trip.timezone);
  const departAt = instantOf(draft.departDate, draft.departTime, trip.timezone);

  const pick = (place: Place) => {
    setDraft((d) => ({ ...d, name: place.name, place }));
    setFocused(false);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const payload = payloadOf(draft, arriveAt, departAt);
    const next = stopErrorsOf(payload);
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    save.mutate(payload, { onSuccess: onDone });
  };

  return (
    <form onSubmit={submit} className="grid gap-4" noValidate>
      <div className="relative">
        <TextField
          label="Place"
          value={draft.name}
          onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value, place: d.place?.name === e.target.value ? d.place : null }))}
          onFocus={() => setFocused(true)}
          onBlur={() => window.setTimeout(() => setFocused(false), BLUR_CLOSE_DELAY_MS)}
          placeholder="Search a city or type any place"
          autoComplete="off"
          error={errors.name}
          hint={draft.place ? 'Distance and travel time will be estimated' : 'Pick a suggestion to get distances'}
          data-autofocus
        />
        {suggestions.length > 0 ? <PlaceSuggestions places={suggestions} onPick={pick} /> : null}
      </div>

      <DayTimeFields
        dayLabel="Arrive"
        timeLabel="Arrival time"
        days={days}
        date={draft.arriveDate}
        time={draft.arriveTime}
        error={errors.arriveAt}
        onDateChange={(value) => set('arriveDate', value)}
        onTimeChange={(value) => set('arriveTime', value)}
      />
      <DayTimeFields
        dayLabel="Leave"
        timeLabel="Leaving time"
        days={days}
        date={draft.departDate}
        time={draft.departTime}
        error={errors.departAt}
        onDateChange={(value) => set('departDate', value)}
        onTimeChange={(value) => set('departTime', value)}
      />
      <StayFields
        hours={draft.stayHours}
        minutes={draft.stayMins}
        onHoursChange={(value) => set('stayHours', value)}
        onMinutesChange={(value) => set('stayMins', value)}
        error={errors.stayMinutes}
        fallback={stayMinutesOf({ stayMinutes: null, arriveAt, departAt })}
      />
      <TextAreaField
        label="Notes"
        value={draft.notes}
        onChange={(e) => set('notes', e.target.value)}
        placeholder="Hotel, booking reference, things to see"
        error={errors.notes}
      />
      <Button type="submit" block size="lg" loading={save.isPending}>
        {target.stop ? 'Save stop' : 'Add stop'}
      </Button>
    </form>
  );
}
