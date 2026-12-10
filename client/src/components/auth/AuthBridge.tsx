'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authStore } from '@/lib/auth';
import { clearAuthDraft } from '@/lib/authDraft';
import { authHref } from '@/lib/nextPath';
import { realtime } from '@/lib/realtime';
import { useSession } from '@/lib/session';

function currentPath(): string {
  return `${window.location.pathname}${window.location.search}`;
}

export function AuthBridge() {
  const client = useQueryClient();
  const router = useRouter();
  const { account } = useSession();
  const accountId = account?.id ?? null;
  const previous = useRef<string | null>(null);

  useEffect(() => {
    authStore.start();
  }, []);

  useEffect(
    () =>
      authStore.onSignOut((notice) => {
        clearAuthDraft();
        realtime.dropAccount();
        client.clear();
        if (notice) router.replace(authHref('/login', currentPath()));
      }),
    [client, router],
  );

  useEffect(() => {
    const last = previous.current;
    previous.current = accountId;
    if (last !== null && accountId !== null && last !== accountId) client.clear();
  }, [accountId, client]);

  return null;
}
