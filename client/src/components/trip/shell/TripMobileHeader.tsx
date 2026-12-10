'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, ChevronLeft, UserPlus } from 'lucide-react';
import { formatDateShort, type MemberDto, type TripDto } from '@tripsplit/shared';
import { NotificationBell } from '@/components/notifications/NotificationBell';
import { Avatar } from '@/components/ui/bits';
import { useSession, type DemoState } from '@/lib/session';
import { PersonaSwitcher } from '../PersonaSwitcher';
import { PeopleLink } from './PeopleLink';

const AVATAR_LIMIT = 6;
const AVATAR_SIZE = 24;
const PROFILE_AVATAR_SIZE = 32;
const PROFILE_AVATAR_COLOR = '#4338CA';

interface TripMobileHeaderProps {
  trip: TripDto;
  base: string;
  members: MemberDto[];
  online: ReadonlySet<string>;
  peopleLabel: string;
  demo: DemoState | null;
  status: ReactNode;
  onInvite: () => void;
}

export function TripMobileHeader({ trip, base, members, online, peopleLabel, demo, status, onInvite }: TripMobileHeaderProps) {
  const { account } = useSession();
  return (
    <header className="sticky top-0 z-30 -mx-4 bg-paper/90 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur lg:hidden">
      <div className="flex items-center gap-2">
        <Link href="/" aria-label="All trips" className="-ml-2 rounded-full p-2 hover:bg-ink/5">
          <ChevronLeft className="size-5" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[18px] font-extrabold tracking-tight">{trip.name}</h1>
          <p className="flex items-center gap-1 truncate text-[12px] text-muted">
            {trip.originLabel}
            <ArrowRight className="size-3" aria-hidden />
            {trip.destinationLabel}
            <span aria-hidden>·</span>
            {formatDateShort(trip.startDate)} to {formatDateShort(trip.endDate)}
          </p>
        </div>
        {demo ? <PersonaSwitcher demo={demo} /> : null}
        <button
          type="button"
          onClick={onInvite}
          aria-label="Invite people"
          className="rounded-full bg-white p-2.5 text-brand shadow-sm hover:shadow"
        >
          <UserPlus className="size-4" aria-hidden />
        </button>
        <NotificationBell />
        {account ? (
          <Link href="/profile" aria-label="Profile" className="-mr-1 rounded-full p-1 hover:bg-ink/5">
            <Avatar name={account.name} color={PROFILE_AVATAR_COLOR} size={PROFILE_AVATAR_SIZE} />
          </Link>
        ) : null}
      </div>
      <div className="mt-2 flex items-center gap-2 pl-8">
        <PeopleLink
          href={`${base}/people`}
          members={members}
          online={online}
          label={peopleLabel}
          max={AVATAR_LIMIT}
          avatarSize={AVATAR_SIZE}
          className="flex items-center gap-2 rounded-full py-0.5 pr-2 hover:bg-ink/5"
        />
        {status}
      </div>
    </header>
  );
}
