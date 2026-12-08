import {
  deriveLegs,
  estimateMinutes,
  groupPlaces,
  itineraryWarnings,
  optimiseOrder,
  roadKm,
  suggestMode,
  type ExpenseDto,
  type LegDto,
  type OptimiseResult,
  type StopDto,
  type TravelMode,
} from '@tripsplit/shared';

const FALLBACK_MODE: TravelMode = 'CAR';
const MIN_MOVABLE_STOPS = 2;

export interface SlotView {
  from: StopDto;
  to: StopDto;
  mode: TravelMode;
  saved: boolean;
  km: number | null;
  minutes: number | null;
}

export interface OrderSuggestion extends OptimiseResult {
  middle: string[];
  names: string[];
}

export interface RouteTotals {
  km: number;
  minutes: number;
  partial: boolean;
}

type LocatedStop = StopDto & { lat: number; lng: number };

function hasCoords(stop: StopDto): stop is LocatedStop {
  return stop.lat !== null && stop.lng !== null;
}

export function slotsOf(stops: StopDto[], legs: LegDto[]): SlotView[] {
  return deriveLegs(stops, legs).map(({ from, to, leg }) => {
    const km = hasCoords(from) && hasCoords(to) ? roadKm(from, to) : null;
    const mode = leg?.mode ?? (km !== null ? suggestMode(km) : FALLBACK_MODE);
    return { from, to, mode, saved: leg !== null, km, minutes: km !== null ? estimateMinutes(km, mode) : null };
  });
}

export function warningsByStop(slots: SlotView[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const w of itineraryWarnings(slots)) map.set(w.toStopId, w.message);
  return map;
}

export function earlierTwins(stops: StopDto[]): Map<string, StopDto> {
  const groups = groupPlaces(stops);
  const firstByRoot = new Map<string, StopDto>();
  const result = new Map<string, StopDto>();
  for (const stop of stops) {
    const root = groups.get(stop.id) ?? stop.id;
    const first = firstByRoot.get(root);
    if (first) result.set(stop.id, first);
    else firstByRoot.set(root, stop);
  }
  return result;
}

export function spendByStop(expenses: ExpenseDto[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const e of expenses) if (e.stopId) map.set(e.stopId, (map.get(e.stopId) ?? 0) + e.amountMinor);
  return map;
}

export function orderSuggestionOf(stops: StopDto[]): OrderSuggestion | null {
  const middle = stops.filter((s) => s.pinned === null);
  if (middle.length < MIN_MOVABLE_STOPS || !stops.every(hasCoords)) return null;
  const result = optimiseOrder(stops.filter(hasCoords).map((s) => ({ id: s.id, lat: s.lat, lng: s.lng })));
  if (result.km >= result.currentKm) return null;
  const names = new Map(stops.map((s) => [s.id, s.name]));
  return { ...result, middle: result.order.slice(1, -1), names: result.order.map((id) => names.get(id) ?? '') };
}

export function totalsOf(slots: SlotView[]): RouteTotals {
  return {
    km: slots.reduce((sum, s) => sum + (s.km ?? 0), 0),
    minutes: slots.reduce((sum, s) => sum + (s.minutes ?? 0), 0),
    partial: slots.some((s) => s.km === null),
  };
}

export function isMovable(stop: StopDto | undefined): boolean {
  return stop !== undefined && stop.pinned === null;
}
