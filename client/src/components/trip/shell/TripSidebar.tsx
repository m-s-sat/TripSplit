'use client';

import Link from 'next/link';
import { ArrowRight, ChevronLeft, Plus, UserPlus } from 'lucide-react';
import { formatDateShort, type MemberDto, type TripDto } from '@tripsplit/shared';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { Avatar } from '@/components/ui/bits';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { useSession, type DemoState } from '@/lib/session';
import { PersonaSwitcher } from '../PersonaSwitcher';
import { ACTIVE_STROKE, IDLE_STROKE, NAV } from './nav';
import { PeopleLink } from './PeopleLink';

const AVATAR_LIMIT = 5;
const AVATAR_SIZE = 26;
const PROFILE_AVATAR_SIZE = 24;
const PROFILE_AVATAR_COLOR = '#4338CA';

interface TripSidebarProps {
  trip: TripDto;
  base: string;
  pathname: string;
  members: MemberDto[];
  online: ReadonlySet<string>;
  peopleLabel: string;
  closed: boolean;
  demo: DemoState | null;
  onAddExpense: () => void;
  onInvite: () => void;
}

interface SidebarNavProps {
  base: string;
  pathname: string;
}

function SidebarNav({ base, pathname }: SidebarNavProps) {
  return (
    <nav aria-label="Trip sections" className="mt-4 grid gap-0.5 px-3">
      {NAV.map((item) => {
        const href = `${base}${item.href}`;
        const active = pathname === href;
        return (
          <Link
            key={item.label}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-semibold transition',
              active ? 'bg-brand-soft text-brand' : 'text-ink-soft hover:bg-ink/5 hover:text-ink',
            )}
          >
            <item.icon className="size-[18px]" strokeWidth={active ? ACTIVE_STROKE : IDLE_STROKE} aria-hidden />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function TripSidebar({
  trip,
  base,
  pathname,
  members,
  online,
  peopleLabel,
  closed,
  demo,
  onAddExpense,
  onInvite,
}: TripSidebarProps) {
  const { account } = useSession();
  return (
    <aside
      aria-label="Trip menu"
      className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-white/80 backdrop-blur lg:flex"
    >
      <div className="flex items-center justify-between gap-2 px-5 pt-5">
        <Link href="/" className="inline-flex items-center gap-1 rounded-lg text-[13px] font-semibold text-muted transition hover:text-ink">
          <ChevronLeft className="size-4" aria-hidden /> All trips
        </Link>
        {account ? (
          <div className="flex min-w-0 items-center gap-1">
            <NotificationBell variant="plain" />
            <Link
              href="/profile"
              className="inline-flex min-w-0 items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2.5 text-[13px] font-semibold text-muted transition hover:bg-ink/5 hover:text-ink"
            >
              <Avatar name={account.name} color={PROFILE_AVATAR_COLOR} size={PROFILE_AVATAR_SIZE} />
              Profile
            </Link>
          </div>
        ) : null}
      </div>
      <div className="mx-4 mt-4 rounded-[22px] bg-ink p-4 text-white">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/50">Trip</p>
        <p className="mt-0.5 text-[17px] font-extrabold leading-snug tracking-tight">{trip.name}</p>
        <p className="mt-1 flex flex-wrap items-center gap-1 text-[12px] text-white/70">
          {trip.originLabel}
          <ArrowRight className="size-3" aria-hidden />
          {trip.destinationLabel}
        </p>
        <p className="text-[12px] text-white/50">
          {formatDateShort(trip.startDate)} to {formatDateShort(trip.endDate)}
        </p>
        <Button variant="accent" block className="mt-4" onClick={onAddExpense} disabled={closed}>
          <Plus className="size-4" aria-hidden /> Add expense
        </Button>
      </div>
      <SidebarNav base={base} pathname={pathname} />
      <div className="mt-auto grid gap-3 border-t border-line p-4">
        {demo ? <PersonaSwitcher demo={demo} /> : null}
        <PeopleLink
          href={`${base}/people`}
          members={members}
          online={online}
          label={peopleLabel}
          max={AVATAR_LIMIT}
          avatarSize={AVATAR_SIZE}
          className="flex items-center gap-2 rounded-xl p-1 hover:bg-ink/5"
        />
        <Button variant="secondary" block size="sm" onClick={onInvite}>
          <UserPlus className="size-4" aria-hidden /> Invite people
        </Button>
      </div>
    </aside>
  );
}
