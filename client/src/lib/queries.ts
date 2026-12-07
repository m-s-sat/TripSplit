'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TripSnapshot } from '@tripsplit/shared';
import { useToast } from '@/components/ui/Toast';
import { ApiError, errorMessage } from './api';
import { api, useSession } from './session';

export const queryKeys = {
  trips: ['trips'] as const,
  allTrips: ['trip'] as const,
  trip: (tripId: string) => ['trip', tripId] as const,
  join: (code: string) => ['join', code] as const,
  me: ['me'] as const,
};

export function useMyTrips() {
  const { session } = useSession();
  return useQuery({ queryKey: [...queryKeys.trips, session?.user.id ?? 'anon'], queryFn: () => api.trips(), enabled: Boolean(session) });
}

export function useTripSnapshot(tripId: string) {
  const { session, ready } = useSession();
  return useQuery({
    queryKey: [...queryKeys.trip(tripId), session?.user.id ?? 'anon'],
    queryFn: () => api.trip(tripId),
    enabled: ready && Boolean(session),
    retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
  });
}

export function useJoinPreview(code: string) {
  const { ready, session } = useSession();
  return useQuery({
    queryKey: [...queryKeys.join(code), session?.user.id ?? 'anon'],
    queryFn: () => api.joinPreview(code),
    enabled: ready,
    retry: false,
  });
}

export interface TripMutationOptions {
  success?: string;
}

export function useTripMutation<Vars>(tripId: string, run: (vars: Vars) => Promise<TripSnapshot>, options: TripMutationOptions = {}) {
  const client = useQueryClient();
  const toast = useToast();
  const { session } = useSession();
  return useMutation({
    mutationFn: run,
    onSuccess: (snapshot) => {
      client.setQueryData([...queryKeys.trip(tripId), session?.user.id ?? 'anon'], snapshot);
      void client.invalidateQueries({ queryKey: queryKeys.trips });
      if (options.success) toast.show(options.success);
    },
    onError: (error) => {
      if (error instanceof ApiError && (error.isConflict || error.code === 'LOCKED')) {
        void client.invalidateQueries({ queryKey: queryKeys.trip(tripId) });
      }
      toast.error(errorMessage(error));
    },
  });
}
