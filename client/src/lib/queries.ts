'use client';

import { keepPreviousData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  InvitationDto,
  InvitationStatus,
  JoinResultDto,
  NotificationPageDto,
  TripDeleteResultDto,
  TripHistoryDto,
  TripSnapshot,
  UnreadCountDto,
} from '@tripsplit/shared';
import { useToast } from '@/components/ui/Toast';
import { ApiError, errorMessage } from './api';
import { markAllReadInPages, markReadInPages, notificationKeys, setInvitationStatus, type NotificationPages } from './notifications';
import { api, useSession } from './session';

const USER_SEARCH_STALE_MS = 30_000;
const UNREAD_STALE_MS = 30_000;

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
  ...notificationKeys,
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
  return useTripRemoval((tripId) => api.deleteTrip(tripId));
}

export function useExitTrip() {
  return useTripRemoval((tripId) => api.exitTrip(tripId));
}

export function useUnreadCount() {
  const { ready, account } = useSession();
  return useQuery({
    queryKey: notificationKeys.unread(account?.id ?? 'anon'),
    queryFn: () => api.unreadNotifications(),
    enabled: ready && account !== null,
    staleTime: UNREAD_STALE_MS,
  });
}

export function useNotifications() {
  const { ready, account } = useSession();
  const client = useQueryClient();
  const accountId = account?.id ?? 'anon';
  return useInfiniteQuery<NotificationPageDto, Error, NotificationPages, ReturnType<typeof notificationKeys.list>, string | undefined>({
    queryKey: notificationKeys.list(accountId),
    queryFn: async ({ pageParam }): Promise<NotificationPageDto> => {
      const page = await api.notifications(pageParam);
      if (pageParam === undefined) client.setQueryData<UnreadCountDto>(notificationKeys.unread(accountId), { unread: page.unread });
      return page;
    },
    initialPageParam: undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: ready && account !== null,
  });
}

export function useMyInvitations() {
  const { ready, account } = useSession();
  return useQuery({
    queryKey: notificationKeys.myInvitations(account?.id ?? 'anon'),
    queryFn: () => api.myInvitations(),
    enabled: ready && account !== null,
  });
}

export function useMarkNotificationsRead() {
  const client = useQueryClient();
  const { account } = useSession();
  const accountId = account?.id ?? 'anon';
  return useMutation<UnreadCountDto, Error, string[]>({
    mutationFn: (ids) => api.markNotificationsRead({ ids }),
    onMutate: (ids) => {
      client.setQueryData<NotificationPages>(notificationKeys.list(accountId), (data) =>
        markReadInPages(data, ids, new Date().toISOString()),
      );
    },
    onSuccess: (result) => client.setQueryData(notificationKeys.unread(accountId), result),
    onError: () => void client.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}

export function useMarkAllNotificationsRead() {
  const client = useQueryClient();
  const toast = useToast();
  const { account } = useSession();
  const accountId = account?.id ?? 'anon';
  return useMutation<UnreadCountDto, Error, void>({
    mutationFn: () => api.markAllNotificationsRead(),
    onSuccess: (result) => {
      client.setQueryData<NotificationPages>(notificationKeys.list(accountId), (data) =>
        markAllReadInPages(data, new Date().toISOString()),
      );
      client.setQueryData(notificationKeys.unread(accountId), result);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

function useInvitationCaches() {
  const client = useQueryClient();
  const { account } = useSession();
  const accountId = account?.id ?? 'anon';
  const settle = (invitationId: string, status: InvitationStatus) => {
    client.setQueryData<InvitationDto[]>(notificationKeys.myInvitations(accountId), (list) =>
      list?.filter((invitation) => invitation.id !== invitationId),
    );
    client.setQueryData<NotificationPages>(notificationKeys.list(accountId), (data) => setInvitationStatus(data, invitationId, status));
  };
  const refresh = () => {
    void client.invalidateQueries({ queryKey: notificationKeys.invitations });
    void client.invalidateQueries({ queryKey: notificationKeys.all });
  };
  return { client, settle, refresh };
}

function isStaleInvite(error: Error): boolean {
  return error instanceof ApiError && (error.isConflict || error.code === 'NOT_FOUND' || error.code === 'LOCKED');
}

export function useAcceptInvitation() {
  const caches = useInvitationCaches();
  return useMutation<JoinResultDto, Error, string>({
    mutationFn: (invitationId) => api.acceptInvitation(invitationId),
    onSuccess: (_result, invitationId) => {
      caches.settle(invitationId, 'ACCEPTED');
      void caches.client.invalidateQueries({ queryKey: queryKeys.trips });
      void caches.client.invalidateQueries({ queryKey: queryKeys.history });
    },
    onError: (error) => {
      if (isStaleInvite(error)) caches.refresh();
    },
  });
}

export function useDeclineInvitation() {
  const caches = useInvitationCaches();
  return useMutation<InvitationDto, Error, string>({
    mutationFn: (invitationId) => api.declineInvitation(invitationId),
    onSuccess: (invitation) => caches.settle(invitation.id, invitation.status),
    onError: (error) => {
      if (isStaleInvite(error)) caches.refresh();
    },
  });
}

function useTripRemoval(run: (tripId: string) => Promise<TripDeleteResultDto>) {
  const client = useQueryClient();
  return useMutation<TripDeleteResultDto, Error, string>({
    mutationFn: run,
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
