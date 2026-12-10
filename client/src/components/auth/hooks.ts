'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { normaliseUsername, usernameProblem, type SessionDto } from '@tripsplit/shared';
import { useToast } from '@/components/ui/Toast';
import { trackEvent } from '@/lib/analytics';
import { authStore, type AuthStatus } from '@/lib/auth';
import { clearAuthDraft } from '@/lib/authDraft';
import { movedTripsMessage } from '@/lib/authFlow';
import { queryKeys } from '@/lib/queries';
import { api, useSession } from '@/lib/session';

const USERNAME_DEBOUNCE_MS = 350;
const USERNAME_STALE_MS = 30_000;
const MAX_SUGGESTIONS = 3;
const SECOND_MS = 1_000;

export type SignInMethod = 'password' | 'email_code' | 'google' | 'password_reset';

export interface FinishOptions {
  method: SignInMethod;
  event?: 'login' | 'sign_up';
  linked?: boolean;
  message?: string;
}

export type FinishSignIn = (session: SessionDto, options: FinishOptions) => void;

export interface Countdown {
  remaining: number;
  start: (seconds: number) => void;
}

export type UsernameStatus = 'idle' | 'invalid' | 'checking' | 'available' | 'taken' | 'unknown';

export interface UsernameCheck {
  username: string;
  status: UsernameStatus;
  message: string;
  suggestions: string[];
}

export function guestToken(): string | undefined {
  return authStore.legacyGuestToken() ?? undefined;
}

export function focusFirstInvalid(form: HTMLFormElement | null): void {
  if (!form) return;
  window.requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
}

export function useCountdown(): Countdown {
  const [span, setSpan] = useState({ until: 0, now: 0 });
  const remaining = Math.max(0, Math.ceil((span.until - span.now) / SECOND_MS));
  const active = remaining > 0;

  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setSpan((current) => ({ ...current, now: Date.now() })), SECOND_MS / 4);
    return () => window.clearInterval(timer);
  }, [active]);

  const start = useCallback((seconds: number) => {
    const now = Date.now();
    setSpan({ until: now + Math.max(0, seconds) * SECOND_MS, now });
  }, []);

  return { remaining, start };
}

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export function useUsernameCheck(raw: string): UsernameCheck {
  const username = normaliseUsername(raw);
  const problem = username ? usernameProblem(username) : null;
  const debounced = useDebouncedValue(username, USERNAME_DEBOUNCE_MS);
  const query = useQuery({
    queryKey: queryKeys.username(debounced),
    queryFn: ({ signal }) => api.checkUsername(debounced, signal),
    enabled: debounced.length > 0 && usernameProblem(debounced) === null,
    staleTime: USERNAME_STALE_MS,
    retry: false,
  });

  if (!username) return { username, status: 'idle', message: '', suggestions: [] };
  if (problem) return { username, status: 'invalid', message: problem, suggestions: [] };
  if (debounced !== username || query.isPending) {
    return { username, status: 'checking', message: 'Checking if this username is free', suggestions: [] };
  }
  if (query.isError) {
    return { username, status: 'unknown', message: 'Could not check this username right now. You can still continue.', suggestions: [] };
  }
  const result = query.data;
  if (result.available) return { username, status: 'available', message: `@${result.username} is available`, suggestions: [] };
  const suggestions = result.suggestions.slice(0, MAX_SUGGESTIONS);
  const reason = (result.reason ?? `@${result.username} is taken`).replace(/\.+$/, '');
  return { username, status: 'taken', message: suggestions.length > 0 ? `${reason}. Try one of these:` : reason, suggestions };
}

export function useSignedInRedirect(next: string): AuthStatus {
  const { status } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (status === 'authenticated') router.replace(next);
  }, [status, next, router]);
  return status;
}

export function useFinishSignIn(next: string): FinishSignIn {
  const router = useRouter();
  const toast = useToast();
  return useCallback(
    (session, options) => {
      clearAuthDraft();
      authStore.signIn(session);
      trackEvent(options.event ?? 'login', { method: options.method });
      const moved = movedTripsMessage(session.mergedTrips);
      if (moved) toast.show(moved);
      if (options.linked) toast.show('Linked Google to your account');
      if (options.message) toast.show(options.message);
      router.replace(next);
    },
    [next, router, toast],
  );
}
