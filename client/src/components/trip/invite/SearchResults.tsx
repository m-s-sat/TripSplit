'use client';

import { Check, Clock, Send } from 'lucide-react';
import type { PublicUserDto } from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { Avatar, Pill, Skeleton } from '@/components/ui/bits';
import { cn } from '@/lib/cn';
import { avatarColor } from '@/lib/search';
import type { TripInvitations } from './useTripInvitations';

const RESULT_AVATAR_SIZE = 36;
const SKELETON_ROWS = 3;

interface SearchResultsProps {
  users: PublicUserDto[];
  updating: boolean;
  controls: TripInvitations;
}

interface ResultRowProps {
  user: PublicUserDto;
  controls: TripInvitations;
}

const listClass = 'divide-y divide-line rounded-[22px] bg-white px-4 shadow-[var(--shadow-card)]';

function RowAction({ user, controls }: ResultRowProps) {
  if (user.inTrip) {
    return (
      <Pill tone="gets">
        <Check className="size-3.5" aria-hidden />
        On this trip
      </Pill>
    );
  }
  const invitationId = user.invitationId;
  if (invitationId !== null) {
    const cancelling = controls.cancellingId === invitationId;
    return (
      <div className="flex shrink-0 items-center gap-1.5">
        <Pill tone="brand">
          <Clock className="size-3.5" aria-hidden />
          Invited
        </Pill>
        <Button
          size="sm"
          variant="ghost"
          loading={cancelling}
          disabled={controls.cancellingId !== null}
          onClick={() => controls.cancel({ invitationId, username: user.username })}
          aria-label={`Cancel the invite to ${user.name}, @${user.username}`}
        >
          {cancelling ? null : 'Cancel'}
        </Button>
      </div>
    );
  }
  const sending = controls.sendingId === user.id;
  return (
    <Button
      size="sm"
      variant="secondary"
      loading={sending}
      disabled={controls.sendingId !== null}
      onClick={() => controls.send(user)}
      aria-label={`Invite ${user.name}, @${user.username}`}
    >
      {sending ? null : <Send className="size-4" aria-hidden />}
      Invite
    </Button>
  );
}

function ResultRow({ user, controls }: ResultRowProps) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Avatar name={user.name} color={avatarColor(user.id)} size={RESULT_AVATAR_SIZE} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold">{user.name}</p>
        <p className="truncate text-[13px] text-muted">@{user.username}</p>
      </div>
      <RowAction user={user} controls={controls} />
    </li>
  );
}

export function SearchResults({ users, updating, controls }: SearchResultsProps) {
  return (
    <ul
      aria-label="People found"
      aria-busy={updating || undefined}
      className={cn(listClass, 'transition-opacity', updating && 'opacity-60')}
    >
      {users.map((user) => (
        <ResultRow key={user.id} user={user} controls={controls} />
      ))}
    </ul>
  );
}

export function SearchSkeleton() {
  return (
    <div className={listClass} aria-hidden>
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <div key={index} className="flex items-center gap-3 py-2.5">
          <Skeleton className="size-9 rounded-full!" />
          <div className="grid flex-1 gap-1.5">
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-9 w-16" />
        </div>
      ))}
    </div>
  );
}
