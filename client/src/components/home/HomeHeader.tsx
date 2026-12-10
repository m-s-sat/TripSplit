'use client';

import Link from 'next/link';
import { LogOut, Plus } from 'lucide-react';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { demoStore, useSession } from '@/lib/session';
import { AccountMenu } from './AccountMenu';
import { Logo } from './Logo';

const PLACEHOLDER_SIZE = 34;

export function HomeHeader() {
  const { status, account, demo } = useSession();

  return (
    <header className="flex items-center justify-between gap-2 py-3 lg:py-6">
      <Logo />
      <div className="flex items-center gap-1.5 sm:gap-2">
        {demo ? (
          <button
            type="button"
            onClick={() => demoStore.exit()}
            aria-label="Exit demo"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3 text-[13px] font-semibold text-muted shadow-sm hover:text-ink"
          >
            <LogOut className="size-3.5" aria-hidden />
            <span className="hidden sm:inline">Exit demo</span>
          </button>
        ) : null}
        <Link
          href="/new"
          className="hidden h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-sm font-semibold text-ink shadow-sm transition hover:shadow md:inline-flex"
        >
          <Plus className="size-4" aria-hidden /> New trip
        </Link>
        {status === 'authenticated' && account ? (
          <>
            <NotificationBell />
            <AccountMenu account={account} />
          </>
        ) : status === 'anonymous' ? (
          <>
            <Link
              href="/login"
              className="inline-flex h-9 items-center rounded-xl px-2.5 text-sm font-semibold text-ink transition hover:bg-ink/5 sm:h-10 sm:px-3.5"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex h-9 items-center rounded-xl bg-brand px-3 text-sm font-semibold text-white shadow-[0_6px_16px_rgb(67_56_202/0.25)] transition hover:bg-brand-dark sm:h-10 sm:px-4"
            >
              Sign up
            </Link>
          </>
        ) : (
          <span className="skeleton rounded-full" style={{ width: PLACEHOLDER_SIZE, height: PLACEHOLDER_SIZE }} aria-hidden />
        )}
      </div>
    </header>
  );
}
