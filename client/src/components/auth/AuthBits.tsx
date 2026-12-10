'use client';

import type { ReactNode } from 'react';
import { AlertCircle, ShieldAlert, X } from 'lucide-react';
import { Skeleton } from '@/components/ui/bits';
import { authStore, type AuthNotice } from '@/lib/auth';

const NOTICE_COPY: Record<AuthNotice, { title: string; body: string }> = {
  SIGNED_IN_ELSEWHERE: {
    title: 'You were signed out on this device',
    body: 'Your account was just signed in on another device. TripSplit keeps one device signed in at a time, so sign in again to continue here.',
  },
  PASSWORD_CHANGED: {
    title: 'Your password was changed',
    body: 'For your safety we signed you out everywhere. Sign in with your new password to continue.',
  },
  EXPIRED: {
    title: 'Your session expired',
    body: 'Sign in again to pick up where you left off.',
  },
};

export function NoticeBanner({ notice }: { notice: AuthNotice | null }) {
  if (!notice) return null;
  const copy = NOTICE_COPY[notice];
  return (
    <div role="alert" className="flex items-start gap-3 rounded-[22px] border border-saffron/20 bg-saffron-soft p-4">
      <ShieldAlert className="mt-0.5 size-5 shrink-0 text-saffron" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="font-bold text-ink">{copy.title}</p>
        <p className="mt-0.5 text-[14px] leading-relaxed text-ink-soft">{copy.body}</p>
      </div>
      <button
        type="button"
        aria-label="Dismiss this message"
        onClick={() => authStore.dismissNotice()}
        className="-mr-1 -mt-1 rounded-full p-2 text-muted transition hover:bg-ink/5 hover:text-ink"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}

export function FormAlert({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-2xl bg-owes-soft px-4 py-3 text-[14px] font-medium text-owes">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{message}</span>
    </p>
  );
}

export function LiveStatus({ message }: { message: string }) {
  return (
    <p role="status" aria-live="polite" className="sr-only">
      {message}
    </p>
  );
}

export function AuthDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="h-px flex-1 bg-line" aria-hidden />
      <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</span>
      <span className="h-px flex-1 bg-line" aria-hidden />
    </div>
  );
}

export function AuthIntro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-[26px] font-extrabold leading-tight tracking-tight">{title}</h2>
      <p className="mt-1 text-[15px] leading-relaxed text-muted">{children}</p>
    </div>
  );
}

export function AuthSkeleton() {
  return (
    <div className="mt-2 grid gap-4" aria-busy="true">
      <p className="sr-only" role="status">
        Loading
      </p>
      <Skeleton className="h-16" />
      <Skeleton className="h-72" />
    </div>
  );
}
