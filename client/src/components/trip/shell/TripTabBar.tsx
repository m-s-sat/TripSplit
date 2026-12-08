'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';
import { cn } from '@/lib/cn';
import { ACTIVE_STROKE, IDLE_STROKE, TABS, type TabItem } from './nav';

const TABS_BEFORE_ADD = 2;

interface TripTabBarProps {
  base: string;
  pathname: string;
  closed: boolean;
  onAddExpense: () => void;
}

interface TabLinkProps {
  tab: TabItem;
  base: string;
  pathname: string;
}

function TabLink({ tab, base, pathname }: TabLinkProps) {
  const href = `${base}${tab.href}`;
  const active = pathname === href;
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition',
        active ? 'text-brand' : 'text-faint hover:text-ink-soft',
      )}
    >
      <tab.icon className="size-[22px]" strokeWidth={active ? ACTIVE_STROKE : IDLE_STROKE} aria-hidden />
      {tab.label}
    </Link>
  );
}

export function TripTabBar({ base, pathname, closed, onAddExpense }: TripTabBarProps) {
  return (
    <nav
      aria-label="Trip sections"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <div className="relative mx-auto grid max-w-lg grid-cols-5 items-end px-2">
        {TABS.slice(0, TABS_BEFORE_ADD).map((tab) => (
          <TabLink key={tab.label} tab={tab} base={base} pathname={pathname} />
        ))}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={onAddExpense}
            disabled={closed}
            aria-label="Add expense"
            className="-mt-6 mb-2 flex size-14 items-center justify-center rounded-[20px] bg-saffron text-white shadow-[0_10px_24px_rgb(234_88_12/0.35)] transition active:scale-95 disabled:bg-faint disabled:shadow-none"
          >
            <Plus className="size-7" aria-hidden />
          </button>
        </div>
        {TABS.slice(TABS_BEFORE_ADD).map((tab) => (
          <TabLink key={tab.label} tab={tab} base={base} pathname={pathname} />
        ))}
      </div>
    </nav>
  );
}
