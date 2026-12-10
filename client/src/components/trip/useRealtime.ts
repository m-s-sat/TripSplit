'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { PresenceEvent, TripChangedEvent } from '@tripsplit/shared';
import { useToast } from '@/components/ui/Toast';
import { queryKeys } from '@/lib/queries';
import { realtime } from '@/lib/realtime';

const REFRESH_DEBOUNCE_MS = 120;

export interface RealtimeState {
  online: ReadonlySet<string>;
  connected: boolean;
}

export function useRealtime(tripId: string, viewerId: string | null, meId: string | null, names: Map<string, string>): RealtimeState {
  const client = useQueryClient();
  const toast = useToast();
  const [online, setOnline] = useState<ReadonlySet<string>>(new Set());
  const [connected, setConnected] = useState(true);
  const refresh = useRef<number | null>(null);
  const latest = useRef({ meId, names });

  useEffect(() => {
    latest.current = { meId, names };
  }, [meId, names]);

  useEffect(() => {
    if (!viewerId) return;
    const socket = realtime.acquire(viewerId);
    const watch = () => socket.emit('trip:watch', tripId, () => undefined);
    const onConnect = () => {
      setConnected(true);
      watch();
      void client.invalidateQueries({ queryKey: queryKeys.trip(tripId) });
    };
    const onDisconnect = () => setConnected(false);
    const onChanged = (event: TripChangedEvent) => {
      if (event.tripId !== tripId) return;
      if (refresh.current) window.clearTimeout(refresh.current);
      refresh.current = window.setTimeout(() => void client.invalidateQueries({ queryKey: queryKeys.trip(tripId) }), REFRESH_DEBOUNCE_MS);
      const { meId: current, names: lookup } = latest.current;
      if (event.actorMemberId && event.actorMemberId !== current) {
        toast.info(`${lookup.get(event.actorMemberId) ?? 'Someone'} just made a change`);
      }
    };
    const onPresence = (event: PresenceEvent) => {
      if (event.tripId === tripId) setOnline(new Set(event.memberIds));
    };
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onDisconnect);
    socket.on('trip:changed', onChanged);
    socket.on('presence', onPresence);
    if (socket.connected) watch();
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onDisconnect);
      socket.off('trip:changed', onChanged);
      socket.off('presence', onPresence);
      if (socket.connected) socket.emit('trip:unwatch', tripId);
      if (refresh.current) window.clearTimeout(refresh.current);
      realtime.release(viewerId);
    };
  }, [tripId, viewerId, client, toast]);

  return { online, connected };
}
