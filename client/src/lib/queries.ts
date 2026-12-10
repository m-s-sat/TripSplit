'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TripDeleteResultDto, TripHistoryDto, TripSnapshot } from '@tripsplit/shared';
import { useToast } from '@/components/ui/Toast';
import { ApiError, errorMessage } from './api';
import { api, useSession } from './session';

const USER_SEARCH_STALE_MS = 30_000;

export const queryKeys = {
  trips: ['trips'] as const,
  allTrips: ['trip'] as const,
  trip: (tripId: string) => ['trip', tripId] as const,
  join: (code: string) => ['join', code] as const,
  me: ['me'] as const,
  history: ['history'] as const,
  username: (username: string) => ['username', username] as const,
  userSearchIn: (tripId: string) => ['user-search', tripId] as const,
  userSearch: (tripId: string, query: string) => ['user-search', tripId, query] as const,
};

export function useMyTrips() {
  const { viewer } = useSession();
  return useQuery({ queryKey: [...queryKeys.trips, viewer?.id ?? 'anon'], queryFn: () => api.trips(), enabled: Boolean(viewer) });
}

export function useTripSnapshot(tripId: string) {
  const { viewer, ready } = useSession();
  return useQuery({
    queryKey: [...queryKeys.trip(tripId), viewer?.id ?? 'anon'],
    queryFn: () => api.trip(tripId),
    enabled: ready && Boolean(viewer),
    retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
  });
}

export function useJoinPreview(code: string) {
  const { ready, viewer } = useSession();
  return useQuery({
    queryKey: [...queryKeys.join(code), viewer?.id ?? 'anon'],
    queryFn: () => api.joinPreview(code),
    enabled: ready,
    retry: false,
  });
}

export function useUserSearch(tripId: string, query: string, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.userSearch(tripId, query),
    queryFn: ({ signal }) => api.searchUsers(query, tripId, signal),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: USER_SEARCH_STALE_MS,
    retry: false,
  });
}

export function useTripHistory() {
  const { ready, account } = useSession();
  return useQuery({
    queryKey: [...queryKeys.history, account?.id ?? 'anon'],
    queryFn: () => api.tripHistory(),
    enabled: ready && account !== null,
  });
}

export function useDeleteTrip() {
  const client = useQueryClient();
  return useMutation<TripDeleteResultDto, Error, string>({
    mutationFn: (tripId) => api.deleteTrip(tripId),
    onSuccess: (result) => {
      client.setQueriesData<TripHistoryDto[]>({ queryKey: queryKeys.history }, (list) => list?.filter((trip) => trip.id !== result.tripId));
      client.removeQueries({ queryKey: queryKeys.trip(result.tripId) });
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: queryKeys.history });
      void client.invalidateQueries({ queryKey: queryKeys.trips });
    },
  });
}

export interface TripMutationOptions<Vars = unknown> {
  success?: string | ((vars: Vars) => string);
}

export function useTripMutation<Vars>(tripId: string, run: (vars: Vars) => Promise<TripSnapshot>, options: TripMutationOptions<Vars> = {}) {
  const client = useQueryClient();
  const toast = useToast();
  const { viewer } = useSession();
  return useMutation({
    mutationFn: run,
    onSuccess: (snapshot, vars) => {
      client.setQueryData([...queryKeys.trip(tripId), viewer?.id ?? 'anon'], snapshot);
      void client.invalidateQueries({ queryKey: queryKeys.trips });
      const success = typeof options.success === 'function' ? options.success(vars) : options.success;
      if (success) toast.show(success);
    },
    onError: (error) => {
      if (error instanceof ApiError && (error.isConflict || error.code === 'LOCKED')) {
        void client.invalidateQueries({ queryKey: queryKeys.trip(tripId) });
      }
      toast.error(errorMessage(error));
    },
  });
}
