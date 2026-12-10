'use client';

import Link from 'next/link';
import { Bell } from 'lucide-react';
import { cn } from '@/lib/cn';
import { badgeText, bellLabel } from '@/lib/notifications';
import { useUnreadCount } from '@/lib/queries';
import { useSession } from '@/lib/session';

export const NOTIFICATIONS_PATH = '/notifications';

type BellVariant = 'raised' | 'plain';

const VARIANTS: Record<BellVariant, string> = {
  raised: 'size-9 bg-white shadow-sm hover:shadow sm:size-10',
  plain: 'size-8 hover:bg-ink/5',
};

interface NotificationBellProps {
  variant?: BellVariant;
}

export function NotificationBell({ variant = 'raised' }: NotificationBellProps) {
  const { account } = useSession();
  const unread = useUnreadCount().data?.unread ?? 0;
  if (!account) return null;
  const badge = badgeText(unread);

  return (
    <Link
      href={NOTIFICATIONS_PATH}
      aria-label={bellLabel(unread)}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-full text-ink-soft transition hover:text-ink',
        VARIANTS[variant],
      )}
    >
      <Bell className="size-[18px]" aria-hidden />
      {badge ? (
        <span
          className="absolute -right-1 -top-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-owes px-1 text-[10px] font-bold leading-none text-white ring-2 ring-paper"
          aria-hidden
        >
          {badge}
        </span>
      ) : null}
    </Link>
  );
}
