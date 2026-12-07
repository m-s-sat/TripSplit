'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { MapPin } from 'lucide-react';
import { createStopSchema, localDateOf, localTimeOf, zonedTimeToIso, type StopDto } from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { SelectField, TextAreaField, TextField } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Sheet';
import { issuesToFields } from '@/lib/forms';
import { findPlace, searchPlaces, type Place } from '@/lib/places';
import { useTripMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { tripDays } from '@/lib/trip';
import { useTripView } from './TripContext';

export interface StopTarget {
  stop: StopDto | null;
  afterStopId: string | null;
  beforeStopId: string | null;
}

interface Draft {
  name: string;
  place: Place | null;
  arriveDate: string;
  arriveTime: string;
  departDate: string;
  departTime: string;
  notes: string;
}

function draftOf(stop: StopDto | null, timeZone: string): Draft {
  return {
    name: stop?.name ?? '',
    place: stop && stop.lat !== null && stop.lng !== null ? { name: stop.name, region: '', lat: stop.lat, lng: stop.lng } : null,
    arriveDate: stop?.arriveAt ? localDateOf(stop.arriveAt, timeZone) : '',
    arriveTime: stop?.arriveAt ? localTimeOf(stop.arriveAt, timeZone) : '',
    departDate: stop?.departAt ? localDateOf(stop.departAt, timeZone) : '',
    departTime: stop?.departAt ? localTimeOf(stop.departAt, timeZone) : '',
    notes: stop?.notes ?? '',
  };
}

export function StopSheet({ target, onClose }: { target: StopTarget | null; onClose: () => void }) {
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

function StopForm({ target, onDone }: { target: StopTarget; onDone: () => void }) {
  const { snapshot, tripId } = useTripView();
  const { trip } = snapshot;
  const days = useMemo(() => tripDays(trip), [trip]);
  const [draft, setDraft] = useState<Draft>(() => draftOf(target.stop, trip.timezone));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [focused, setFocused] = useState(false);
  const suggestions = useMemo(
    () => (focused ? searchPlaces(draft.name, 5).filter((p) => p.name !== draft.name) : []),
    [draft.name, focused],
  );

  const save = useTripMutation(
    tripId,
    (payload: { name: string; lat: number | null; lng: number | null; arriveAt: string | null; departAt: string | null; notes: string }) =>
      target.stop
        ? api.updateStop(tripId, target.stop.id, { ...payload, version: target.stop.version })
        : api.addStop(tripId, { ...payload, afterStopId: target.afterStopId, beforeStopId: target.beforeStopId }),
    { success: target.stop ? 'Stop updated' : 'Stop added' },
  );

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }));

  const instant = (date: string, time: string): string | null => (date ? zonedTimeToIso(date, time || '12:00', trip.timezone) : null);

  const pick = (place: Place) => {
    setDraft((d) => ({ ...d, name: place.name, place }));
    setFocused(false);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const typed = draft.name.trim();
    const place = draft.place && draft.place.name === typed ? draft.place : findPlace(typed);
    const payload = {
      name: typed,
      lat: place?.lat ?? null,
      lng: place?.lng ?? null,
      arriveAt: instant(draft.arriveDate, draft.arriveTime),
      departAt: instant(draft.departDate, draft.departTime),
      notes: draft.notes,
    };
    const parsed = createStopSchema.safeParse(payload);
    const next = parsed.success ? {} : issuesToFields(parsed.error.issues);
    if (payload.arriveAt && payload.departAt && Date.parse(payload.departAt) < Date.parse(payload.arriveAt)) {
      next.departAt = 'Leave after you arrive';
    }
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
          onBlur={() => window.setTimeout(() => setFocused(false), 120)}
          placeholder="Search a city or type any place"
          autoComplete="off"
          error={errors.name}
          hint={draft.place ? 'Distance and travel time will be estimated' : 'Pick a suggestion to get distances'}
          data-autofocus
        />
        {suggestions.length > 0 ? (
          <ul
            className="absolute inset-x-0 top-[78px] z-10 overflow-hidden rounded-2xl border border-line bg-white shadow-lg"
            role="listbox"
            aria-label="Place suggestions"
          >
            {suggestions.map((place) => (
              <li key={place.name}>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(place)}
                  className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-paper"
                >
                  <MapPin className="size-4 text-brand" aria-hidden />
                  <span className="flex-1 text-[14px] font-semibold">{place.name}</span>
                  <span className="text-[12px] text-faint">{place.region}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
        <SelectField label="Arrive" value={draft.arriveDate} onChange={(e) => set('arriveDate', e.target.value)} error={errors.arriveAt}>
          <option value="">Not set</option>
          {days.map((d) => (
            <option key={d.date} value={d.date}>
              {d.label}, {d.short}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Time"
          type="time"
          value={draft.arriveTime}
          onChange={(e) => set('arriveTime', e.target.value)}
          disabled={!draft.arriveDate}
          className="w-32"
        />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
        <SelectField label="Leave" value={draft.departDate} onChange={(e) => set('departDate', e.target.value)} error={errors.departAt}>
          <option value="">Not set</option>
          {days.map((d) => (
            <option key={d.date} value={d.date}>
              {d.label}, {d.short}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Time"
          type="time"
          value={draft.departTime}
          onChange={(e) => set('departTime', e.target.value)}
          disabled={!draft.departDate}
          className="w-32"
        />
      </div>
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
