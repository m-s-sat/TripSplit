'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { AccountTripEvent, NotificationEvent, NotificationSyncEvent, SessionRevokedEvent } from '@tripsplit/shared';
import { useToast } from '@/components/ui/Toast';
import { authStore } from '@/lib/auth';
import { accountTripMessage } from '@/lib/authFlow';
import { applyNotificationEvent, applyNotificationSync, isTripPath, notificationKeys } from '@/lib/notifications';
import { queryKeys } from '@/lib/queries';
import { realtime } from '@/lib/realtime';
import { useSession } from '@/lib/session';

export function AccountRealtime() {
  const { account } = useSession();
  const accountId = account?.id ?? null;
  const client = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const location = useRef(pathname);

  useEffect(() => {
    location.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (!accountId) return;
    const socket = realtime.acquire(accountId);
    const onConnect = () => {
      void client.invalidateQueries({ queryKey: notificationKeys.unread(accountId) });
      void client.invalidateQueries({ queryKey: notificationKeys.list(accountId) });
      void client.invalidateQueries({ queryKey: notificationKeys.myInvitations(accountId) });
    };
    const onRevoked = (event: SessionRevokedEvent) => authStore.revoke(event.reason);
    const onTrip = (event: AccountTripEvent) => {
      void client.invalidateQueries({ queryKey: queryKeys.trips });
      void client.invalidateQueries({ queryKey: queryKeys.history });
      if (event.change === 'DELETED' || event.change === 'EXITED') {
        client.removeQueries({ queryKey: queryKeys.trip(event.tripId) });
        if (isTripPath(location.current, event.tripId)) router.replace('/');
      }
      toast.info(accountTripMessage(event));
    };
    const onNotification = (event: NotificationEvent) => {
      const note = applyNotificationEvent(client, accountId, event);
      const href = note.href;
      if (href && !location.current.startsWith(href)) toast.show(note.message, { label: 'View', run: () => router.push(href) });
      else toast.info(note.message);
    };
    const onSync = (event: NotificationSyncEvent) => applyNotificationSync(client, accountId, event);
    socket.on('connect', onConnect);
    socket.on('session:revoked', onRevoked);
    socket.on('account:trip', onTrip);
    socket.on('notification:new', onNotification);
    socket.on('notification:sync', onSync);
    return () => {
      socket.off('connect', onConnect);
      socket.off('session:revoked', onRevoked);
      socket.off('account:trip', onTrip);
      socket.off('notification:new', onNotification);
      socket.off('notification:sync', onSync);
      realtime.release(accountId);
    };
  }, [accountId, client, toast, router]);

  return null;
}
