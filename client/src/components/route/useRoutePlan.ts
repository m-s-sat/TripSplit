'use client';

import { useMemo } from 'react';
import { sortStops, type StopDto, type TripSnapshot } from '@tripsplit/shared';
import {
  earlierTwins,
  orderSuggestionOf,
  slotsOf,
  spendByStop,
  totalsOf,
  warningsByStop,
  type OrderSuggestion,
  type RouteTotals,
  type SlotView,
} from './plan';

export interface RoutePlan {
  stops: StopDto[];
  slots: SlotView[];
  warnings: Map<string, string>;
  twins: Map<string, StopDto>;
  spentAt: Map<string, number>;
  suggestion: OrderSuggestion | null;
  totals: RouteTotals;
}

export function useRoutePlan(snapshot: TripSnapshot): RoutePlan {
  const stops = useMemo(() => sortStops(snapshot.stops), [snapshot.stops]);
  const slots = useMemo(() => slotsOf(stops, snapshot.legs), [stops, snapshot.legs]);
  const warnings = useMemo(() => warningsByStop(slots), [slots]);
  const twins = useMemo(() => earlierTwins(stops), [stops]);
  const spentAt = useMemo(() => spendByStop(snapshot.expenses), [snapshot.expenses]);
  const suggestion = useMemo(() => orderSuggestionOf(stops), [stops]);
  return { stops, slots, warnings, twins, spentAt, suggestion, totals: totalsOf(slots) };
}
