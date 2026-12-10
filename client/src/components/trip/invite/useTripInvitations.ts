'use client';

import { useQueryClient } from '@tanstack/react-query';
import type { PublicUserDto, UserSearchDto } from '@tripsplit/shared';
import { useTripView } from '@/components/trip/TripContext';
import { queryKeys, useTripMutation } from '@/lib/queries';
import { clearInvitation, invitationFor, inviteSentMessage, markUserInvited } from '@/lib/search';
import { api } from '@/lib/session';
import { defaultActiveFrom } from './joinDay';

export interface CancelTarget {
  invitationId: string;
  username: string;
}

export interface TripInvitations {
  send: (user: PublicUserDto) => void;
  cancel: (target: CancelTarget) => void;
  sendingId: string | null;
  cancellingId: string | null;
}

export function useTripInvitations(): TripInvitations {
  const { tripId, snapshot } = useTripView();
  const client = useQueryClient();
  const searchKey = queryKeys.userSearchIn(tripId);

  const sendMutation = useTripMutation(
    tripId,
    (user: PublicUserDto) => api.sendInvitation(tripId, { userId: user.id, activeFrom: defaultActiveFrom(snapshot.trip, Date.now()) }),
    { success: (user) => inviteSentMessage(user.username) },
  );

  const cancelMutation = useTripMutation(tripId, (target: CancelTarget) => api.cancelInvitation(tripId, target.invitationId), {
    success: (target) => `Invite to @${target.username} cancelled`,
  });

  const refreshSearch = () => void client.invalidateQueries({ queryKey: searchKey });

  const send = (user: PublicUserDto) =>
    sendMutation.mutate(user, {
      onSuccess: (next) => {
        const invitationId = invitationFor(next, user.id);
        if (invitationId === null) refreshSearch();
        else client.setQueriesData<UserSearchDto>({ queryKey: searchKey }, (data) => markUserInvited(data, user.id, invitationId));
      },
      onError: refreshSearch,
    });

  const cancel = (target: CancelTarget) =>
    cancelMutation.mutate(target, {
      onSuccess: () => client.setQueriesData<UserSearchDto>({ queryKey: searchKey }, (data) => clearInvitation(data, target.invitationId)),
      onError: refreshSearch,
    });

  return {
    send,
    cancel,
    sendingId: sendMutation.isPending ? (sendMutation.variables?.id ?? null) : null,
    cancellingId: cancelMutation.isPending ? (cancelMutation.variables?.invitationId ?? null) : null,
  };
}
