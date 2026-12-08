import { createStopSchema, localDateOf, localTimeOf, zonedTimeToIso, type StopDto } from '@tripsplit/shared';
import { issuesToFields } from '@/lib/forms';
import { findPlace, type Place } from '@/lib/places';
import { MINUTES_PER_HOUR, stayFromDraft } from './stay';

const DEFAULT_TIME = '12:00';
const STAY_ERROR = 'Use whole hours and minutes, up to 90 days';
const DEPART_ERROR = 'Leave after you arrive';

export interface StopTarget {
  stop: StopDto | null;
  afterStopId: string | null;
  beforeStopId: string | null;
}

export interface StopDraft {
  name: string;
  place: Place | null;
  arriveDate: string;
  arriveTime: string;
  departDate: string;
  departTime: string;
  stayHours: string;
  stayMins: string;
  notes: string;
}

export interface StopPayload {
  name: string;
  lat: number | null;
  lng: number | null;
  arriveAt: string | null;
  departAt: string | null;
  stayMinutes: number | null;
  notes: string;
}

export type StopErrors = Record<string, string>;

export function draftOf(stop: StopDto | null, timeZone: string): StopDraft {
  const stay = stop?.stayMinutes ?? null;
  return {
    name: stop?.name ?? '',
    place: stop && stop.lat !== null && stop.lng !== null ? { name: stop.name, region: '', lat: stop.lat, lng: stop.lng } : null,
    arriveDate: stop?.arriveAt ? localDateOf(stop.arriveAt, timeZone) : '',
    arriveTime: stop?.arriveAt ? localTimeOf(stop.arriveAt, timeZone) : '',
    departDate: stop?.departAt ? localDateOf(stop.departAt, timeZone) : '',
    departTime: stop?.departAt ? localTimeOf(stop.departAt, timeZone) : '',
    stayHours: stay === null ? '' : String(Math.floor(stay / MINUTES_PER_HOUR)),
    stayMins: stay === null ? '' : String(stay % MINUTES_PER_HOUR),
    notes: stop?.notes ?? '',
  };
}

export function instantOf(date: string, time: string, timeZone: string): string | null {
  return date ? zonedTimeToIso(date, time || DEFAULT_TIME, timeZone) : null;
}

export function payloadOf(draft: StopDraft, arriveAt: string | null, departAt: string | null): StopPayload {
  const typed = draft.name.trim();
  const place = draft.place && draft.place.name === typed ? draft.place : findPlace(typed);
  return {
    name: typed,
    lat: place?.lat ?? null,
    lng: place?.lng ?? null,
    arriveAt,
    departAt,
    stayMinutes: stayFromDraft(draft.stayHours, draft.stayMins),
    notes: draft.notes,
  };
}

export function stopErrorsOf(payload: StopPayload): StopErrors {
  const parsed = createStopSchema.safeParse(payload);
  const errors: StopErrors = parsed.success ? {} : issuesToFields(parsed.error.issues);
  if (errors.stayMinutes) errors.stayMinutes = STAY_ERROR;
  if (payload.arriveAt && payload.departAt && Date.parse(payload.departAt) < Date.parse(payload.arriveAt)) {
    errors.departAt = DEPART_ERROR;
  }
  return errors;
}
