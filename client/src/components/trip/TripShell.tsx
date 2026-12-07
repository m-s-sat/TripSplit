'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BarChart3,
  ChevronLeft,
  Home,
  Lock,
  MapPinned,
  Plus,
  ReceiptText,
  Scale,
  SearchX,
  UserPlus,
  Users,
  WifiOff,
} from 'lucide-react';
import { formatDateShort, type ExpenseDto } from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { Avatar, EmptyState, Pill, Skeleton } from '@/components/ui/bits';
import { useToast } from '@/components/ui/Toast';
import { ApiError, errorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import { queryKeys, useTripSnapshot } from '@/lib/queries';
import { realtime } from '@/lib/realtime';
import { useSession } from '@/lib/session';
import { memberMap } from '@/lib/trip';
import { ExpenseSheet } from './ExpenseSheet';
import { InviteSheet } from './InviteSheet';
import { PersonaSwitcher } from './PersonaSwitcher';
import { TripContext, type TripView } from './TripContext';

const NAV = [
  { href: '', label: 'Overview', title: 'Overview', icon: Home },
  { href: '/route', label: 'Route', title: 'Route plan', icon: MapPinned },
  { href: '/expenses', label: 'Expenses', title: 'All expenses', icon: ReceiptText },
  { href: '/balances', label: 'Balances', title: 'Balances', icon: Scale },
  { href: '/report', label: 'Report', title: 'Trip report', icon: BarChart3 },
  { href: '/people', label: 'People', title: 'People', icon: Users },
];

const TABS = [
  { href: '', label: 'Trip', icon: Home },
  { href: '/route', label: 'Route', icon: MapPinned },
  { href: '/balances', label: 'Balances', icon: Scale },
  { href: '/report', label: 'Report', icon: BarChart3 },
];

function ShellSkeleton() {
  return (
    <div className="mx-auto w-full max-w-lg px-4 pt-6 sm:max-w-2xl lg:max-w-3xl lg:pt-12 xl:max-w-5xl">
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="mt-2 h-4 w-1/2" />
      <Skeleton className="mt-6 h-40" />
      <Skeleton className="mt-3 h-24" />
      <Skeleton className="mt-3 h-24" />
    </div>
  );
}

function useRealtime(tripId: string, token: string | null, meId: string | null, names: Map<string, string>) {
  const client = useQueryClient();
  const toast = useToast();
  const [online, setOnline] = useState<ReadonlySet<string>>(new Set());
  const [connected, setConnected] = useState(true);
  const refresh = useRef<number | null>(null);
  const latest = useRef({ meId, names });

  useEffect(() => {
    latest.current = { meId, names };
  }, [meId, names]);

  useEffect(() => {
    if (!token) return;
    const socket = realtime.connect(token);
    const watch = () => socket.emit('trip:watch', tripId, () => undefined);
    const onConnect = () => {
      setConnected(true);
      watch();
      void client.invalidateQueries({ queryKey: queryKeys.trip(tripId) });
    };
    const onDisconnect = () => setConnected(false);
    const onChanged = (event: { tripId: string; actorMemberId: string | null }) => {
      if (event.tripId !== tripId) return;
      if (refresh.current) window.clearTimeout(refresh.current);
      refresh.current = window.setTimeout(() => void client.invalidateQueries({ queryKey: queryKeys.trip(tripId) }), 120);
      const { meId: current, names: lookup } = latest.current;
      if (event.actorMemberId && event.actorMemberId !== current) {
        toast.info(`${lookup.get(event.actorMemberId) ?? 'Someone'} just made a change`);
      }
    };
    const onPresence = (event: { tripId: string; memberIds: string[] }) => {
      if (event.tripId === tripId) setOnline(new Set(event.memberIds));
    };
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('trip:changed', onChanged);
    socket.on('presence', onPresence);
    if (socket.connected) watch();
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('trip:changed', onChanged);
      socket.off('presence', onPresence);
      socket.emit('trip:unwatch', tripId);
      if (refresh.current) window.clearTimeout(refresh.current);
    };
  }, [tripId, token, client, toast]);

  return { online, connected };
}

export function TripShell({ tripId, children }: { tripId: string; children: ReactNode }) {
  const pathname = usePathname();
  const { session, demo, ready } = useSession();
  const query = useTripSnapshot(tripId);
  const snapshot = query.data;
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseDto | undefined>();
  const [inviteOpen, setInviteOpen] = useState(false);

  const names = useMemo(() => new Map((snapshot?.members ?? []).map((m) => [m.id, m.displayName])), [snapshot?.members]);
  const { online, connected } = useRealtime(tripId, session?.token ?? null, snapshot?.me.memberId ?? null, names);

  useEffect(() => {
    if (window.location.search.includes('invite=1')) {
      setInviteOpen(true);
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  const openExpense = useCallback((expense?: ExpenseDto) => {
    setEditing(expense);
    setExpenseOpen(true);
  }, []);
  const openInvite = useCallback(() => setInviteOpen(true), []);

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

  if (!ready || (session && query.isPending)) return <ShellSkeleton />;

  if (!session || (query.error instanceof ApiError && query.error.status === 403)) {
    return (
      <main className="mx-auto w-full max-w-lg px-4 pt-10">
        <EmptyState
          icon={<Lock className="size-5" aria-hidden />}
          title="This trip is private"
          body="Open the invite link from your group to join, or start your own trip."
          action={
            <Link href="/" className="text-sm font-semibold text-brand">
              Go home
            </Link>
          }
        />
      </main>
    );
  }

  if (query.isError || !view) {
    return (
      <main className="mx-auto w-full max-w-lg px-4 pt-10">
        <EmptyState
          icon={<SearchX className="size-5" aria-hidden />}
          title="Could not open this trip"
          body={errorMessage(query.error)}
          action={
            <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
              Try again
            </Button>
          }
        />
      </main>
    );
  }

  const { trip } = view.snapshot;
  const base = `/t/${tripId}`;
  const onlineMembers = view.snapshot.members.filter((m) => online.has(m.id));
  const demoHere = demo && demo.tripId === tripId ? demo : null;
  const current = NAV.find((item) => pathname === `${base}${item.href}`) ?? NAV[0];
  const peopleLabel = onlineMembers.length > 0 ? `${onlineMembers.length} online` : `${view.snapshot.members.length} people`;
  const statusPills = (
    <>
      {!connected ? (
        <Pill tone="warn">
          <WifiOff className="size-3" aria-hidden /> Reconnecting
        </Pill>
      ) : null}
      {view.isClosed ? (
        <Pill>
          <Lock className="size-3" aria-hidden /> Closed
        </Pill>
      ) : null}
      {trip.isDemo ? <Pill tone="warn">Demo</Pill> : null}
    </>
  );

  return (
    <TripContext.Provider value={view}>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-white/80 backdrop-blur lg:flex">
        <div className="px-5 pt-5">
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-lg text-[13px] font-semibold text-muted transition hover:text-ink"
          >
            <ChevronLeft className="size-4" aria-hidden /> All trips
          </Link>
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
          <Button variant="accent" block className="mt-4" onClick={() => openExpense()} disabled={view.isClosed}>
            <Plus className="size-4" aria-hidden /> Add expense
          </Button>
        </div>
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
                <item.icon className="size-[18px]" strokeWidth={active ? 2.4 : 2} aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto grid gap-3 border-t border-line p-4">
          {demoHere ? <PersonaSwitcher demo={demoHere} /> : null}
          <Link href={`${base}/people`} className="flex items-center gap-2 rounded-xl p-1 hover:bg-ink/5" aria-label="People on this trip">
            <span className="flex -space-x-1.5">
              {view.snapshot.members.slice(0, 5).map((m) => (
                <Avatar key={m.id} name={m.displayName} color={m.color} size={26} online={online.has(m.id)} />
              ))}
            </span>
            <span className="text-[12px] font-medium text-muted">{peopleLabel}</span>
          </Link>
          <Button variant="secondary" block size="sm" onClick={openInvite}>
            <UserPlus className="size-4" aria-hidden /> Invite people
          </Button>
        </div>
      </aside>

      <div className="lg:pl-64">
        <div className="mx-auto min-h-dvh w-full max-w-lg px-4 pb-32 sm:max-w-2xl lg:max-w-3xl lg:px-8 lg:pb-16 xl:max-w-6xl xl:px-10">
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
              {demoHere ? <PersonaSwitcher demo={demoHere} /> : null}
              <button
                type="button"
                onClick={openInvite}
                aria-label="Invite people"
                className="rounded-full bg-white p-2.5 text-brand shadow-sm hover:shadow"
              >
                <UserPlus className="size-4" aria-hidden />
              </button>
            </div>
            <div className="mt-2 flex items-center gap-2 pl-8">
              <Link
                href={`${base}/people`}
                className="flex items-center gap-2 rounded-full py-0.5 pr-2 hover:bg-ink/5"
                aria-label="People on this trip"
              >
                <span className="flex -space-x-1.5">
                  {view.snapshot.members.slice(0, 6).map((m) => (
                    <Avatar key={m.id} name={m.displayName} color={m.color} size={24} online={online.has(m.id)} />
                  ))}
                </span>
                <span className="text-[12px] font-medium text-muted">{peopleLabel}</span>
              </Link>
              {statusPills}
            </div>
          </header>

          <div className="hidden items-end justify-between gap-4 pb-6 pt-10 lg:flex">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-muted">{trip.name}</p>
              <h1 className="text-[30px] font-extrabold leading-tight tracking-tight">{current.title}</h1>
            </div>
            <div className="flex shrink-0 items-center gap-2">{statusPills}</div>
          </div>

          <main className="fade-in" key={pathname}>
            {children}
          </main>
        </div>
      </div>

      <nav
        aria-label="Trip sections"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <div className="relative mx-auto grid max-w-lg grid-cols-5 items-end px-2">
          {TABS.slice(0, 2).map((tab) => (
            <TabLink
              key={tab.label}
              href={`${base}${tab.href}`}
              label={tab.label}
              icon={tab.icon}
              active={pathname === `${base}${tab.href}`}
            />
          ))}
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => openExpense()}
              disabled={view.isClosed}
              aria-label="Add expense"
              className="-mt-6 mb-2 flex size-14 items-center justify-center rounded-[20px] bg-saffron text-white shadow-[0_10px_24px_rgb(234_88_12/0.35)] transition active:scale-95 disabled:bg-faint disabled:shadow-none"
            >
              <Plus className="size-7" aria-hidden />
            </button>
          </div>
          {TABS.slice(2).map((tab) => (
            <TabLink
              key={tab.label}
              href={`${base}${tab.href}`}
              label={tab.label}
              icon={tab.icon}
              active={pathname === `${base}${tab.href}`}
            />
          ))}
        </div>
      </nav>

      <ExpenseSheet open={expenseOpen} onClose={() => setExpenseOpen(false)} expense={editing} />
      <InviteSheet open={inviteOpen} onClose={() => setInviteOpen(false)} code={trip.joinCode} tripName={trip.name} />
    </TripContext.Provider>
  );
}

function TabLink({ href, label, icon: Icon, active }: { href: string; label: string; icon: typeof Home; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition',
        active ? 'text-brand' : 'text-faint hover:text-ink-soft',
      )}
    >
      <Icon className="size-[22px]" strokeWidth={active ? 2.4 : 2} aria-hidden />
      {label}
    </Link>
  );
}
