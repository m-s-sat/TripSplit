'use client';

import type { TravelMode } from '@tripsplit/shared';
import { useTripMutation } from '@/lib/queries';
import { api } from '@/lib/session';

export interface LegChoice {
  fromStopId: string;
  toStopId: string;
  mode: TravelMode;
}

export interface StopMove {
  stopId: string;
  afterStopId: string;
}

export function useRouteMutations(tripId: string) {
  const setLeg = useTripMutation(tripId, (input: LegChoice) => api.setLeg(tripId, input));
  const move = useTripMutation(tripId, (input: StopMove) =>
    api.moveStop(tripId, input.stopId, { afterStopId: input.afterStopId, beforeStopId: null }),
  );
  const remove = useTripMutation(tripId, (stopId: string) => api.removeStop(tripId, stopId), { success: 'Stop removed' });
  const reorder = useTripMutation(tripId, (order: string[]) => api.reorderStops(tripId, order), { success: 'Route reordered' });
  return { setLeg, move, remove, reorder };
}
