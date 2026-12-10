'use client';

import { Check, UserRoundPlus } from 'lucide-react';
import type { PublicUserDto } from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { Avatar, Pill, Skeleton } from '@/components/ui/bits';
import { cn } from '@/lib/cn';
import { avatarColor } from '@/lib/search';

const RESULT_AVATAR_SIZE = 36;
const SKELETON_ROWS = 3;

interface SearchResultsProps {
  users: PublicUserDto[];
  updating: boolean;
  addingId: string | null;
  onAdd: (user: PublicUserDto) => void;
}

interface ResultRowProps {
  user: PublicUserDto;
  onTrip: boolean;
  adding: boolean;
  canAdd: boolean;
  onAdd: (user: PublicUserDto) => void;
}

const listClass = 'divide-y divide-line rounded-[22px] bg-white px-4 shadow-[var(--shadow-card)]';

function ResultRow({ user, onTrip, adding, canAdd, onAdd }: ResultRowProps) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <Avatar name={user.name} color={avatarColor(user.id)} size={RESULT_AVATAR_SIZE} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold">{user.name}</p>
        <p className="truncate text-[13px] text-muted">@{user.username}</p>
      </div>
      {onTrip ? (
        <Pill tone="gets">
          <Check className="size-3.5" aria-hidden />
          On this trip
        </Pill>
      ) : (
        <Button
          size="sm"
          variant="secondary"
          loading={adding}
          disabled={!canAdd}
          onClick={() => onAdd(user)}
          aria-label={`Add ${user.name}, @${user.username}`}
        >
          {adding ? null : <UserRoundPlus className="size-4" aria-hidden />}
          Add
        </Button>
      )}
    </li>
  );
}

export function SearchResults({ users, updating, addingId, onAdd }: SearchResultsProps) {
  return (
    <ul
      aria-label="People found"
      aria-busy={updating || undefined}
      className={cn(listClass, 'transition-opacity', updating && 'opacity-60')}
    >
      {users.map((user) => (
        <ResultRow key={user.id} user={user} onTrip={user.inTrip} adding={addingId === user.id} canAdd={addingId === null} onAdd={onAdd} />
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
