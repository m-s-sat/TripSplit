'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ArrowRight, CalendarDays, Clock, LogOut, MapPinned, Plus, Route, Sparkles, Users, Wallet } from 'lucide-react';
import { formatDateShort, formatMoney } from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { Avatar, Card, EmptyState, Pill, SectionTitle, Skeleton } from '@/components/ui/bits';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/api';
import { useMyTrips } from '@/lib/queries';
import { HeroPreview } from '@/components/home/HeroPreview';
import { api, sessionStore, useSession } from '@/lib/session';

function Logo() {
  return (
    <span className="flex items-center gap-2">
      <span className="flex size-9 items-center justify-center rounded-xl bg-brand text-white shadow-[var(--shadow-float)]">
        <Route className="size-5" aria-hidden />
      </span>
      <span className="text-lg font-extrabold tracking-tight">TripSplit</span>
    </span>
  );
}

const FEATURES = [
  {
    icon: Users,
    title: 'Fair for late joiners',
    body: 'Someone arriving on Day 4 only shares costs from Day 4. Leaving early works the same way.',
  },
  {
    icon: MapPinned,
    title: 'Route everyone can edit',
    body: 'Add stops in any order, pick a travel mode per leg and find the shortest route.',
  },
  {
    icon: Wallet,
    title: 'Fewest payments to settle',
    body: 'Balances update live for everyone, and the trip settles in the smallest number of payments.',
  },
];

const STEPS = [
  'Start a trip and add the stops on your route.',
  'Share the invite code. Friends can join from any day.',
  'Log expenses as you go. Balances update live.',
  'Settle in the fewest payments, with one tap UPI.',
];

export default function HomePage() {
  const router = useRouter();
  const toast = useToast();
  const { session, demo, ready } = useSession();
  const trips = useMyTrips();
  const [code, setCode] = useState('');
  const [startingDemo, setStartingDemo] = useState(false);

  const startDemo = async () => {
    setStartingDemo(true);
    try {
      const result = await api.startDemo();
      sessionStore.startDemo(result);
      router.push(`/t/${result.tripId}`);
    } catch (error) {
      toast.error(errorMessage(error));
      setStartingDemo(false);
    }
  };

  const join = (event: FormEvent) => {
    event.preventDefault();
    const clean = code.trim().toUpperCase();
    if (clean.length < 4) {
      toast.error('Enter the invite code you were sent');
      return;
    }
    router.push(`/j/${clean}`);
  };

  const list = trips.data ?? [];
  const hasTrips = list.length > 0;

  return (
    <main className="mx-auto min-h-dvh w-full max-w-lg px-4 pb-16 pt-[max(1rem,env(safe-area-inset-top))] sm:max-w-2xl lg:max-w-6xl lg:px-8">
      <header className="flex items-center justify-between py-3 lg:py-6">
        <Logo />
        <div className="flex items-center gap-2">
          {ready && session && demo ? (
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
          {ready && session ? <Avatar name={session.user.name} color="#4338CA" size={34} /> : null}
        </div>
      </header>

      <section className="relative mt-4 overflow-hidden rounded-[28px] bg-ink px-6 pb-6 pt-7 text-white shadow-[var(--shadow-card)] lg:mt-2 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center lg:gap-12 lg:rounded-[36px] lg:px-14 lg:py-16">
        <div
          className="pointer-events-none absolute -left-24 -top-24 hidden size-72 rounded-full bg-brand/30 blur-3xl lg:block"
          aria-hidden
        />
        <div className="relative">
          <Pill tone="warn">
            <Sparkles className="size-3.5" aria-hidden /> Group trips, sorted
          </Pill>
          <h1 className="mt-4 text-[30px] font-extrabold leading-[1.1] tracking-tight sm:text-[40px] lg:text-[54px] lg:leading-[1.04]">
            Plan the route.
            <br />
            Split the bill.
            <br />
            <span className="text-saffron-bright">Settle in one tap.</span>
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-white/70 lg:mt-5 lg:max-w-xl lg:text-[17px]">
            A shared trip planner where everyone edits live, every expense is split fairly by who was actually there, and the trip settles
            in the fewest payments.
          </p>
          <div className="mt-6 grid gap-2.5 sm:grid-cols-2 lg:mt-8 lg:flex lg:flex-wrap lg:gap-3">
            <Button variant="accent" size="lg" block className="lg:w-auto lg:px-7" onClick={startDemo} loading={startingDemo}>
              Try the live demo
              <ArrowRight className="size-4" aria-hidden />
            </Button>
            <Link
              href="/new"
              className="inline-flex h-13 items-center justify-center gap-2 rounded-2xl bg-white/10 text-base font-semibold text-white transition hover:bg-white/15 lg:px-7"
            >
              <Plus className="size-4" aria-hidden />
              Start a new trip
            </Link>
          </div>
          <p className="mt-3 text-center text-[12px] text-white/50 sm:text-left lg:mt-4">
            The demo is a private copy of a finished Rajasthan trip with 4 friends.
          </p>
        </div>
        <div className="relative hidden lg:block">
          <HeroPreview />
        </div>
      </section>

      <div className="mt-4 flex flex-col lg:mt-10 lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-10">
        <aside className="order-first grid gap-4 lg:sticky lg:top-6 lg:order-none lg:col-start-2 lg:row-start-1">
          <form onSubmit={join} className="flex gap-2 rounded-[22px] bg-white p-2 shadow-[var(--shadow-card)] lg:flex-col lg:gap-3 lg:p-5">
            <div className="hidden lg:block">
              <p className="text-[16px] font-bold">Got an invite code?</p>
              <p className="mt-0.5 text-[13px] text-muted">Enter the code from your group to join their trip.</p>
            </div>
            <label htmlFor="join-code" className="sr-only">
              Invite code
            </label>
            <input
              id="join-code"
              value={code}
              onChange={(e) =>
                setCode(
                  e.target.value
                    .toUpperCase()
                    .replace(/[^A-Z0-9]/g, '')
                    .slice(0, 8),
                )
              }
              placeholder="Have an invite code?"
              autoCapitalize="characters"
              autoComplete="off"
              className="h-12 min-w-0 flex-1 rounded-2xl bg-paper px-4 text-[15px] font-semibold tracking-widest placeholder:font-medium placeholder:tracking-normal placeholder:text-faint focus:outline-none focus:ring-4 focus:ring-brand/10 lg:flex-none"
            />
            <Button type="submit" variant="primary" className="h-12 px-5">
              Join
            </Button>
          </form>
          <Card className="hidden lg:block">
            <p className="text-[16px] font-bold">How it works</p>
            <ol className="mt-3 grid gap-3">
              {STEPS.map((step, i) => (
                <li key={step} className="flex items-start gap-3 text-[14px] text-ink-soft">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[12px] font-bold text-brand">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </Card>
        </aside>

        <div className="min-w-0 lg:col-start-1 lg:row-start-1 lg:[&>*:first-child]:mt-0">
          {ready && session ? (
            <>
              <SectionTitle
                action={
                  hasTrips ? (
                    <Link href="/new" className="text-[13px] font-semibold text-brand">
                      New trip
                    </Link>
                  ) : undefined
                }
              >
                Your trips
              </SectionTitle>
              {trips.isPending ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Skeleton className="h-28" />
                  <Skeleton className="h-28" />
                </div>
              ) : trips.isError ? (
                <EmptyState
                  icon={<Clock className="size-5" aria-hidden />}
                  title="Could not load your trips"
                  body={errorMessage(trips.error)}
                  action={
                    <Button variant="secondary" size="sm" onClick={() => void trips.refetch()}>
                      Try again
                    </Button>
                  }
                />
              ) : hasTrips ? (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {list.map((trip) => (
                    <li key={trip.id}>
                      <Link href={`/t/${trip.id}`} className="block h-full transition active:scale-[0.99]">
                        <Card className="h-full transition hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgb(15_18_38/0.10)]">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="truncate text-[17px] font-bold">{trip.name}</h3>
                              <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
                                {trip.originLabel}
                                <ArrowRight className="size-3.5" aria-hidden />
                                {trip.destinationLabel}
                              </p>
                            </div>
                            {trip.isDemo ? <Pill tone="warn">Demo</Pill> : trip.status === 'CLOSED' ? <Pill>Closed</Pill> : null}
                          </div>
                          <div className="mt-4 flex items-center justify-between text-[13px] text-muted">
                            <span className="flex items-center gap-1.5">
                              <CalendarDays className="size-3.5" aria-hidden />
                              {formatDateShort(trip.startDate)} to {formatDateShort(trip.endDate)}
                              <span aria-hidden>·</span>
                              {trip.memberCount} people
                            </span>
                            <span className="font-semibold text-ink">{formatMoney(trip.totalMinor, trip.currency, { compact: true })}</span>
                          </div>
                          <div className="mt-3">
                            {trip.myNet === 0 ? (
                              <Pill>You are settled</Pill>
                            ) : trip.myNet > 0 ? (
                              <Pill tone="gets">You get back {formatMoney(trip.myNet, trip.currency)}</Pill>
                            ) : (
                              <Pill tone="owes">You owe {formatMoney(-trip.myNet, trip.currency)}</Pill>
                            )}
                          </div>
                        </Card>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon={<MapPinned className="size-5" aria-hidden />}
                  title="No trips yet"
                  body="Start a trip and share the invite link, or try the demo to see how it works."
                  action={
                    <Link
                      href="/new"
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-semibold text-white"
                    >
                      <Plus className="size-4" aria-hidden /> Start a trip
                    </Link>
                  }
                />
              )}
            </>
          ) : null}

          <SectionTitle>Why TripSplit</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-3">
            {FEATURES.map((feature) => (
              <Card key={feature.title} className="flex gap-3.5 sm:flex-col sm:gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                  <feature.icon className="size-5" aria-hidden />
                </span>
                <div>
                  <h3 className="font-bold">{feature.title}</h3>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted">{feature.body}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
