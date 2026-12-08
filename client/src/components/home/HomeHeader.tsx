'use client';

import Link from 'next/link';
import { LogOut, Plus } from 'lucide-react';
import { Avatar } from '@/components/ui/bits';
import { sessionStore } from '@/lib/session';
import { Logo } from './Logo';

const USER_AVATAR_COLOR = '#4338CA';
const USER_AVATAR_SIZE = 34;

interface HomeHeaderProps {
  userName: string | null;
  inDemo: boolean;
}

export function HomeHeader({ userName, inDemo }: HomeHeaderProps) {
  return (
    <header className="flex items-center justify-between py-3 lg:py-6">
      <Logo />
      <div className="flex items-center gap-2">
        {inDemo ? (
          <button
            type="button"
            onClick={() => sessionStore.exitDemo()}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold text-muted shadow-sm hover:text-ink"
          >
            <LogOut className="size-3.5" aria-hidden />
            Exit demo
          </button>
        ) : null}
        <Link
          href="/new"
          className="hidden h-10 items-center gap-1.5 rounded-xl bg-white px-4 text-sm font-semibold text-ink shadow-sm transition hover:shadow md:inline-flex"
        >
          <Plus className="size-4" aria-hidden /> New trip
        </Link>
        {userName !== null ? <Avatar name={userName} color={USER_AVATAR_COLOR} size={USER_AVATAR_SIZE} /> : null}
      </div>
    </header>
  );
}
