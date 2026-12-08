import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing';
import { DisjointSet } from './dsu';
import { compareIds } from './hash';
import type { TravelMode } from './types';

export const MODE_INFO: Record<TravelMode, { label: string; kmh: number; overheadMin: number; color: string }> = {
  CAR: { label: 'Car / cab', kmh: 50, overheadMin: 0, color: '#4338CA' },
  BUS: { label: 'Bus', kmh: 40, overheadMin: 15, color: '#0E7490' },
  TRAIN: { label: 'Train', kmh: 60, overheadMin: 20, color: '#7C3AED' },
  FLIGHT: { label: 'Flight', kmh: 650, overheadMin: 120, color: '#BE185D' },
  BIKE: { label: 'Bike', kmh: 35, overheadMin: 0, color: '#C2410C' },
  WALK: { label: 'Walk', kmh: 5, overheadMin: 0, color: '#15803D' },
};

export const ROAD_FACTOR = 1.25;

export function keyBetween(before: string | null, after: string | null): string {
  return generateKeyBetween(before, after);
}

export function keysBetween(before: string | null, after: string | null, count: number): string[] {
  return generateNKeysBetween(before, after, count);
}

export function canInsertBetween(before: string | null, after: string | null): boolean {
  return before === null || after === null || before < after;
}

export function compareOrder(a: { orderKey: string; id: string }, b: { orderKey: string; id: string }): number {
  if (a.orderKey < b.orderKey) return -1;
  if (a.orderKey > b.orderKey) return 1;
  return compareIds(a.id, b.id);
}

export function sortStops<T extends { orderKey: string; id: string }>(stops: T[]): T[] {
  return [...stops].sort(compareOrder);
}

export function legKey(fromStopId: string, toStopId: string): string {
  return `${fromStopId}>${toStopId}`;
}

export interface LegSlot<S, L> {
  from: S;
  to: S;
  leg: L | null;
}

export function deriveLegs<S extends { id: string }, L extends { fromStopId: string; toStopId: string }>(
  sortedStops: S[],
  legs: L[],
): Array<LegSlot<S, L>> {
  const byKey = new Map<string, L>();
  for (const leg of legs) byKey.set(legKey(leg.fromStopId, leg.toStopId), leg);
  const slots: Array<LegSlot<S, L>> = [];
  for (let i = 0; i < sortedStops.length - 1; i++) {
    const from = sortedStops[i];
    const to = sortedStops[i + 1];
    slots.push({ from, to, leg: byKey.get(legKey(from.id, to.id)) ?? null });
  }
  return slots;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function roadKm(a: GeoPoint, b: GeoPoint): number {
  return Math.round(haversineKm(a, b) * ROAD_FACTOR);
}

export function suggestMode(km: number): TravelMode {
  if (km < 2) return 'WALK';
  if (km < 40) return 'CAR';
  if (km < 400) return 'TRAIN';
  return 'FLIGHT';
}

export function estimateMinutes(km: number, mode: TravelMode): number {
  const info = MODE_INFO[mode];
  return Math.round((km / info.kmh) * 60) + info.overheadMin;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export interface OptimisePoint extends GeoPoint {
  id: string;
}

export interface OptimiseResult {
  order: string[];
  km: number;
  currentKm: number;
  method: 'exact' | 'heuristic';
}

function pathLength(dist: number[][], order: number[]): number {
  let total = 0;
  for (let i = 0; i < order.length - 1; i++) total += dist[order[i]][order[i + 1]];
  return total;
}

export function optimiseOrder(points: OptimisePoint[]): OptimiseResult {
  const n = points.length;
  const dist = points.map((a) => points.map((b) => roadKm(a, b)));
  const identity = points.map((_, i) => i);
  const currentKm = pathLength(dist, identity);
  if (n <= 3) return { order: points.map((p) => p.id), km: currentKm, currentKm, method: 'exact' };

  const middle = identity.slice(1, -1);
  const last = n - 1;
  if (middle.length <= 12) {
    const m = middle.length;
    const size = 1 << m;
    const cost = Array.from({ length: size }, () => new Array<number>(m).fill(Number.POSITIVE_INFINITY));
    const prev = Array.from({ length: size }, () => new Array<number>(m).fill(-1));
    for (let j = 0; j < m; j++) cost[1 << j][j] = dist[0][middle[j]];
    for (let mask = 1; mask < size; mask++) {
      for (let j = 0; j < m; j++) {
        if (!(mask & (1 << j)) || cost[mask][j] === Number.POSITIVE_INFINITY) continue;
        for (let k = 0; k < m; k++) {
          if (mask & (1 << k)) continue;
          const next = mask | (1 << k);
          const value = cost[mask][j] + dist[middle[j]][middle[k]];
          if (value < cost[next][k]) {
            cost[next][k] = value;
            prev[next][k] = j;
          }
        }
      }
    }
    const full = size - 1;
    let bestEnd = 0;
    let best = Number.POSITIVE_INFINITY;
    for (let j = 0; j < m; j++) {
      const value = cost[full][j] + dist[middle[j]][last];
      if (value < best) {
        best = value;
        bestEnd = j;
      }
    }
    const sequence: number[] = [];
    let mask = full;
    let cursor = bestEnd;
    while (cursor !== -1) {
      sequence.push(middle[cursor]);
      const before = prev[mask][cursor];
      mask ^= 1 << cursor;
      cursor = before;
    }
    sequence.reverse();
    const order = [0, ...sequence, last];
    const km = pathLength(dist, order);
    if (km >= currentKm) return { order: points.map((p) => p.id), km: currentKm, currentKm, method: 'exact' };
    return { order: order.map((i) => points[i].id), km, currentKm, method: 'exact' };
  }

  const visited = new Set<number>([0]);
  const order = [0];
  while (order.length < n - 1) {
    const at = order[order.length - 1];
    let pick = -1;
    for (const candidate of middle) {
      if (visited.has(candidate)) continue;
      if (pick === -1 || dist[at][candidate] < dist[at][pick]) pick = candidate;
    }
    visited.add(pick);
    order.push(pick);
  }
  order.push(last);
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 1; i < n - 2; i++) {
      for (let k = i + 1; k < n - 1; k++) {
        const delta =
          dist[order[i - 1]][order[k]] + dist[order[i]][order[k + 1]] - dist[order[i - 1]][order[i]] - dist[order[k]][order[k + 1]];
        if (delta < 0) {
          order.splice(i, k - i + 1, ...order.slice(i, k + 1).reverse());
          improved = true;
        }
      }
    }
  }
  const km = pathLength(dist, order);
  if (km >= currentKm) return { order: points.map((p) => p.id), km: currentKm, currentKm, method: 'heuristic' };
  return { order: order.map((i) => points[i].id), km, currentKm, method: 'heuristic' };
}

const GENERIC_PREFIXES = new Set([
  'new',
  'old',
  'north',
  'south',
  'east',
  'west',
  'the',
  'san',
  'los',
  'las',
  'saint',
  'st',
  'port',
  'fort',
  'mount',
  'lake',
]);

export function normalisePlace(name: string): string {
  const words = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  if (words.length === 0) return '';
  if (words[0].length >= 4 && !GENERIC_PREFIXES.has(words[0])) return words[0];
  return words.join(' ');
}

export function groupPlaces(stops: Array<{ id: string; name: string; lat: number | null; lng: number | null }>): Map<string, string> {
  const dsu = new DisjointSet();
  for (const stop of stops) dsu.add(stop.id);
  for (let i = 0; i < stops.length; i++) {
    for (let j = i + 1; j < stops.length; j++) {
      const a = stops[i];
      const b = stops[j];
      const sameName = normalisePlace(a.name) !== '' && normalisePlace(a.name) === normalisePlace(b.name);
      const near =
        a.lat !== null &&
        a.lng !== null &&
        b.lat !== null &&
        b.lng !== null &&
        haversineKm({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }) <= 2;
      if (sameName || near) dsu.union(a.id, b.id);
    }
  }
  const result = new Map<string, string>();
  for (const stop of stops) result.set(stop.id, dsu.find(stop.id));
  return result;
}

export function itineraryWarnings(
  slots: Array<{
    from: { id: string; name: string; departAt: string | null };
    to: { id: string; name: string; arriveAt: string | null };
    minutes: number | null;
  }>,
): Array<{ toStopId: string; message: string }> {
  const warnings: Array<{ toStopId: string; message: string }> = [];
  for (const slot of slots) {
    if (!slot.from.departAt || !slot.to.arriveAt) continue;
    const depart = Date.parse(slot.from.departAt);
    const arrive = Date.parse(slot.to.arriveAt);
    if (arrive < depart) {
      warnings.push({ toStopId: slot.to.id, message: `Arrives at ${slot.to.name} before leaving ${slot.from.name}` });
    } else if (slot.minutes !== null && arrive - depart < slot.minutes * 60_000 * 0.8) {
      warnings.push({ toStopId: slot.to.id, message: `Tight: the trip to ${slot.to.name} usually takes ${formatDuration(slot.minutes)}` });
    }
  }
  return warnings;
}
