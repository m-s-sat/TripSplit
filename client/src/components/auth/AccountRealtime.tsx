'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { AccountTripEvent, SessionRevokedEvent } from '@tripsplit/shared';
import { useToast } from '@/components/ui/Toast';
import { authStore } from '@/lib/auth';
import { accountTripMessage } from '@/lib/authFlow';
import { queryKeys } from '@/lib/queries';
import { realtime } from '@/lib/realtime';
import { useSession } from '@/lib/session';

export function AccountRealtime() {
  const { account } = useSession();
  const accountId = account?.id ?? null;
  const client = useQueryClient();
  const toast = useToast();

  useEffect(() => {
    if (!accountId) return;
    const socket = realtime.acquire(accountId);
    const onRevoked = (event: SessionRevokedEvent) => authStore.revoke(event.reason);
    const onTrip = (event: AccountTripEvent) => {
      void client.invalidateQueries({ queryKey: queryKeys.trips });
      void client.invalidateQueries({ queryKey: queryKeys.history });
      if (event.change === 'DELETED') void client.invalidateQueries({ queryKey: queryKeys.trip(event.tripId) });
      toast.info(accountTripMessage(event));
    };
    socket.on('session:revoked', onRevoked);
    socket.on('account:trip', onTrip);
    return () => {
      socket.off('session:revoked', onRevoked);
      socket.off('account:trip', onTrip);
      realtime.release(accountId);
    };
  }, [accountId, client, toast]);

  return null;
}
