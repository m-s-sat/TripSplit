'use client';

import { useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { SearchX, UserRoundCheck } from 'lucide-react';
import type { PublicUserDto, UserSearchDto } from '@tripsplit/shared';
import { useTripView } from '@/components/trip/TripContext';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/Field';
import { errorMessage } from '@/lib/api';
import { queryKeys, useTripMutation, useUserSearch } from '@/lib/queries';
import {
  SEARCH_DEBOUNCE_MS,
  SEARCH_MAX_LENGTH,
  USERNAME_SEARCH_MIN_LENGTH,
  classifySearch,
  markUserInTrip,
  sameIntent,
  searchAnnouncement,
  searchStatus,
  searchableIntent,
  type SearchStatus,
} from '@/lib/search';
import { api, useSession } from '@/lib/session';
import { EmailInviteCard } from './EmailInviteCard';
import { defaultActiveFrom } from './joinDay';
import { SearchResults, SearchSkeleton } from './SearchResults';
import { useDebouncedValue } from './timing';
import type { EmailInvites } from './useEmailInvites';

interface PeopleSearchProps {
  invites: EmailInvites;
}

interface NoteProps {
  icon?: ReactNode;
  title: string;
  body?: string;
}

function Note({ icon, title, body }: NoteProps) {
  return (
    <div className="flex items-start gap-3 rounded-[22px] border border-dashed border-line bg-white/60 p-4">
      {icon ? <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">{icon}</span> : null}
      <div className="min-w-0">
        <p className="text-[14px] font-semibold">{title}</p>
        {body ? <p className="mt-0.5 text-[13px] text-muted">{body}</p> : null}
      </div>
    </div>
  );
}

export function PeopleSearch({ invites }: PeopleSearchProps) {
  const { tripId, snapshot } = useTripView();
  const { account } = useSession();
  const client = useQueryClient();
  const [raw, setRaw] = useState('');
  const settledRaw = useDebouncedValue(raw, SEARCH_DEBOUNCE_MS);

  const intent = classifySearch(raw);
  const settled = classifySearch(settledRaw);
  const target = searchableIntent(settled);
  const current = target !== null && sameIntent(settled, intent);
  const search = useUserSearch(tripId, target?.query ?? '', target !== null && searchableIntent(intent) !== null);
  const fresh = current && search.data !== undefined && !search.isPlaceholderData;
  const status = searchStatus(
    intent,
    { data: search.data, fresh, error: current && search.isError ? errorMessage(search.error) : null },
    { username: account?.username ?? null, email: account?.email ?? null },
  );

  const add = useTripMutation(
    tripId,
    (user: PublicUserDto) => api.addAccountMember(tripId, { userId: user.id, activeFrom: defaultActiveFrom(snapshot.trip, Date.now()) }),
    { success: (user) => `Added @${user.username}` },
  );

  const addUser = (user: PublicUserDto) => {
    add.mutate(user, {
      onSuccess: () => {
        client.setQueriesData<UserSearchDto>({ queryKey: queryKeys.userSearchIn(tripId) }, (data) => markUserInTrip(data, user.id));
      },
      onError: () => void client.invalidateQueries({ queryKey: queryKeys.userSearchIn(tripId) }),
    });
  };

  return (
    <div>
      <TextField
        label="Username or email"
        type="search"
        value={raw}
        onChange={(event) => setRaw(event.target.value)}
        placeholder="@riya or riya@example.com"
        hint="Find friends by @username, or type a full email to invite someone new."
        maxLength={SEARCH_MAX_LENGTH}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        inputMode="email"
        enterKeyHint="search"
      />
      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {searchAnnouncement(status)}
      </p>
      <div className="mt-3 empty:mt-0">
        <SearchBody
          status={status}
          addingId={add.isPending ? (add.variables?.id ?? null) : null}
          onAdd={addUser}
          onRetry={() => void search.refetch()}
          invites={invites}
        />
      </div>
    </div>
  );
}

interface SearchBodyProps {
  status: SearchStatus;
  addingId: string | null;
  onAdd: (user: PublicUserDto) => void;
  onRetry: () => void;
  invites: EmailInvites;
}

function SearchBody({ status, addingId, onAdd, onRetry, invites }: SearchBodyProps) {
  switch (status.kind) {
    case 'IDLE':
      return null;
    case 'TOO_SHORT':
      return <p className="px-1 text-[13px] text-muted">Type at least {USERNAME_SEARCH_MIN_LENGTH} characters of their username.</p>;
    case 'PARTIAL_EMAIL':
      return <p className="px-1 text-[13px] text-muted">Keep typing the full email.</p>;
    case 'LOADING':
      return <SearchSkeleton />;
    case 'ERROR':
      return (
        <div className="flex items-center gap-3 rounded-[22px] bg-owes-soft p-4">
          <p className="min-w-0 flex-1 text-[13px] font-medium text-owes">{status.message}</p>
          <Button size="sm" variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      );
    case 'FOUND':
      return <SearchResults users={status.users} updating={status.updating} addingId={addingId} onAdd={onAdd} />;
    case 'SELF':
      return <Note icon={<UserRoundCheck className="size-4" aria-hidden />} title="That is you" body="You are already on this trip." />;
    case 'NO_USERNAME':
      return (
        <Note
          icon={<SearchX className="size-4" aria-hidden />}
          title="Username not found"
          body="Check the spelling, or type their email address to send them an invite."
        />
      );
    case 'NO_ACCOUNT':
      return (
        <EmailInviteCard
          email={status.email}
          invite={invites.sent.get(status.email)}
          sending={invites.sending === status.email}
          onSend={invites.send}
        />
      );
  }
}
