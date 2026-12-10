'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState, type FocusEvent } from 'react';
import { LogOut, UserRound } from 'lucide-react';
import type { AccountDto } from '@tripsplit/shared';
import { Avatar } from '@/components/ui/bits';
import { useToast } from '@/components/ui/Toast';
import { authStore } from '@/lib/auth';
import { cn } from '@/lib/cn';

const AVATAR_COLOR = '#4338CA';
const AVATAR_SIZE = 34;
const PANEL_AVATAR_SIZE = 40;

const ITEM =
  'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] font-semibold text-ink-soft transition hover:bg-ink/5 hover:text-ink';

export function AccountMenu({ account }: { account: AccountDto }) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const toast = useToast();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const handle = account.username ? `@${account.username}` : account.email;

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && root.current && !root.current.contains(event.target)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const onBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
    if (event.relatedTarget) setOpen(false);
  };

  const signOut = async () => {
    setLeaving(true);
    await authStore.signOut();
    setLeaving(false);
    setOpen(false);
    toast.info('You are signed out');
  };

  return (
    <div ref={root} className="relative" onBlur={onBlur}>
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`Account menu for ${account.name}`}
        onClick={() => setOpen((value) => !value)}
        className="flex rounded-full transition hover:opacity-90"
      >
        <Avatar name={account.name} color={AVATAR_COLOR} size={AVATAR_SIZE} />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className={cn(
          'absolute right-0 top-[calc(100%+0.5rem)] z-40 w-[min(18rem,calc(100vw-2rem))] rounded-[22px] bg-white p-2 shadow-[0_18px_40px_rgb(15_18_38/0.16)] ring-1 ring-line',
          open && 'fade-in',
        )}
      >
        <div className="flex items-center gap-3 px-3 pb-3 pt-2">
          <Avatar name={account.name} color={AVATAR_COLOR} size={PANEL_AVATAR_SIZE} />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold text-ink">{account.name}</p>
            {handle ? <p className="truncate text-[13px] text-muted">{handle}</p> : null}
          </div>
        </div>
        <div className="grid gap-0.5 border-t border-line pt-2">
          <Link href="/profile" className={ITEM} onClick={() => setOpen(false)}>
            <UserRound className="size-4" aria-hidden />
            Profile
          </Link>
          <button type="button" className={ITEM} onClick={() => void signOut()} disabled={leaving} aria-busy={leaving || undefined}>
            <LogOut className="size-4" aria-hidden />
            {leaving ? 'Signing out' : 'Sign out'}
          </button>
        </div>
      </div>
    </div>
  );
}
