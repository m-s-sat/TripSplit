'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ExpenseDto } from '@tripsplit/shared';
import { Main } from '@/components/ui/Landmarks';
import { ApiError } from '@/lib/api';
import { authHref } from '@/lib/nextPath';
import { useTripSnapshot } from '@/lib/queries';
import { useSession } from '@/lib/session';
import { memberMap } from '@/lib/trip';
import { ExpenseSheet } from './ExpenseSheet';
import { InviteSheet } from './InviteSheet';
import { currentNavItem } from './shell/nav';
import { ShellSkeleton, TripLoadError, TripLocked } from './shell/ShellStates';
import { StatusPills } from './shell/StatusPills';
import { TripMobileHeader } from './shell/TripMobileHeader';
import { TripSidebar } from './shell/TripSidebar';
import { TripTabBar } from './shell/TripTabBar';
import { useInviteSheet } from './shell/useInviteSheet';
import { TripContext, type TripView } from './TripContext';
import { useRealtime } from './useRealtime';

const FORBIDDEN_STATUS = 403;

interface TripShellProps {
  tripId: string;
  children: ReactNode;
}

export function TripShell({ tripId, children }: TripShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { viewer, demo, ready } = useSession();
  const signInNeeded = ready && viewer === null;
  const query = useTripSnapshot(tripId);
  const snapshot = query.data;
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseDto | undefined>();
  const invite = useInviteSheet(pathname);

  const names = useMemo(() => new Map((snapshot?.members ?? []).map((m) => [m.id, m.displayName])), [snapshot?.members]);
  const { online, connected } = useRealtime(tripId, viewer?.id ?? null, snapshot?.me.memberId ?? null, names);

  useEffect(() => {
    if (signInNeeded) router.replace(authHref('/login', pathname));
  }, [signInNeeded, pathname, router]);

  const openExpense = useCallback((expense?: ExpenseDto) => {
    setEditing(expense);
    setExpenseOpen(true);
  }, []);
  const openInvite = invite.show;

  const view = useMemo<TripView | null>(() => {
    if (!snapshot) return null;
    const members = memberMap(snapshot);
    const me = members.get(snapshot.me.memberId);
    if (!me) return null;
    return {
      tripId,
      snapshot,
      members,
      me,
      isAdmin: snapshot.me.role === 'ADMIN',
      isClosed: snapshot.trip.status === 'CLOSED',
      online,
      currency: snapshot.trip.currency,
      openExpense,
      openInvite,
    };
  }, [snapshot, tripId, online, openExpense, openInvite]);

  if (!ready || signInNeeded || query.isPending) return <ShellSkeleton />;
  if (query.error instanceof ApiError && query.error.status === FORBIDDEN_STATUS) return <TripLocked message={query.error.message} />;
  if (query.isError || !view) return <TripLoadError error={query.error} onRetry={() => void query.refetch()} />;

  const { trip, members } = view.snapshot;
  const base = `/t/${tripId}`;
  const onlineCount = members.filter((m) => online.has(m.id)).length;
  const demoHere = demo && demo.tripId === tripId ? demo : null;
  const current = currentNavItem(pathname, base);
  const peopleLabel = onlineCount > 0 ? `${onlineCount} online` : `${members.length} people`;
  const addExpense = () => openExpense();
  const status = <StatusPills connected={connected} closed={view.isClosed} demo={trip.isDemo} />;

  return (
    <TripContext.Provider value={view}>
      <TripSidebar
        trip={trip}
        base={base}
        pathname={pathname}
        members={members}
        online={online}
        peopleLabel={peopleLabel}
        closed={view.isClosed}
        demo={demoHere}
        onAddExpense={addExpense}
        onInvite={openInvite}
      />

      <div className="lg:pl-64">
        <div className="mx-auto min-h-dvh w-full max-w-lg px-4 pb-32 sm:max-w-2xl lg:max-w-3xl lg:px-8 lg:pb-16 xl:max-w-6xl xl:px-10">
          <TripMobileHeader
            trip={trip}
            base={base}
            members={members}
            online={online}
            peopleLabel={peopleLabel}
            demo={demoHere}
            status={status}
            onInvite={openInvite}
          />

          <Main className="fade-in" key={pathname}>
            <div className="hidden items-end justify-between gap-4 pb-6 pt-10 lg:flex">
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-muted">{trip.name}</p>
                <h1 className="text-[30px] font-extrabold leading-tight tracking-tight">{current.title}</h1>
              </div>
              <div className="flex shrink-0 items-center gap-2">{status}</div>
            </div>
            {children}
          </Main>
        </div>
      </div>

      <TripTabBar base={base} pathname={pathname} closed={view.isClosed} onAddExpense={addExpense} />

      <ExpenseSheet open={expenseOpen} onClose={() => setExpenseOpen(false)} expense={editing} />
      <InviteSheet open={invite.open} onClose={invite.hide} code={trip.joinCode} tripName={trip.name} />
    </TripContext.Provider>
  );
}
