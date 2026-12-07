'use client';

import Link from 'next/link';
import { AlertTriangle, ArrowRight, ChevronRight, ReceiptText, Sparkles } from 'lucide-react';
import { MODE_INFO, formatMoney, sortStops } from '@tripsplit/shared';
import { ExpenseRow, timeAgo } from '@/components/trip/ExpenseRow';
import { useTripView } from '@/components/trip/TripContext';
import { Button } from '@/components/ui/Button';
import { Avatar, Card, EmptyState, SectionTitle, TwoColumn } from '@/components/ui/bits';
import { cn } from '@/lib/cn';
import { tripDays } from '@/lib/trip';

export default function OverviewPage() {
  const { snapshot, me, members, tripId, openExpense, isClosed } = useTripView();
  const { trip, ledger, expenses } = snapshot;
  const mine = ledger[me.id] ?? { paid: 0, consumed: 0, sent: 0, received: 0, net: 0 };
  const days = tripDays(trip);
  const review = expenses.filter((e) => e.needsReview);
  const myPlan = snapshot.plan.filter((t) => t.fromMemberId === me.id || t.toMemberId === me.id);
  const stops = sortStops(snapshot.stops);
  const legMode = (from: string, to: string) => snapshot.legs.find((l) => l.fromStopId === from && l.toStopId === to)?.mode ?? null;

  return (
    <TwoColumn
      main={
        <>
          <section
            className={cn(
              'mt-1 rounded-[26px] p-5 text-white shadow-[var(--shadow-card)]',
              mine.net > 0
                ? 'bg-[linear-gradient(135deg,#065f46,#047857)]'
                : mine.net < 0
                  ? 'bg-[linear-gradient(135deg,#991b1b,#b91c1c)]'
                  : 'bg-ink',
            )}
          >
            <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-white/60">Your balance</p>
            <p className="mt-1 text-[34px] font-extrabold leading-tight tracking-tight tabular-nums">
              {mine.net === 0 ? 'All settled' : formatMoney(Math.abs(mine.net), trip.currency)}
            </p>
            <p className="text-[15px] text-white/80">
              {mine.net > 0 ? 'The group owes you' : mine.net < 0 ? 'You owe the group' : 'Nothing to pay or collect'}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 text-[13px]">
              <div className="rounded-2xl bg-white/10 px-3 py-2">
                <p className="text-white/60">You paid</p>
                <p className="font-bold tabular-nums">{formatMoney(mine.paid, trip.currency)}</p>
              </div>
              <div className="rounded-2xl bg-white/10 px-3 py-2">
                <p className="text-white/60">Your share</p>
                <p className="font-bold tabular-nums">{formatMoney(mine.consumed, trip.currency)}</p>
              </div>
            </div>
            {myPlan.length > 0 ? (
              <Link
                href={`/t/${tripId}/balances`}
                className="mt-3 flex items-center justify-between rounded-2xl bg-white px-4 py-3 text-[14px] font-semibold text-ink transition hover:bg-white/90"
              >
                <span>
                  {myPlan.length === 1
                    ? myPlan[0].fromMemberId === me.id
                      ? `Pay ${members.get(myPlan[0].toMemberId)?.displayName ?? 'them'} ${formatMoney(myPlan[0].amountMinor, trip.currency)}`
                      : `Collect ${formatMoney(myPlan[0].amountMinor, trip.currency)} from ${members.get(myPlan[0].fromMemberId)?.displayName ?? 'them'}`
                    : `Settle up in ${myPlan.length} payments`}
                </span>
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            ) : null}
          </section>

          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              { label: 'Total spent', value: formatMoney(snapshot.totalMinor, trip.currency, { compact: true }) },
              {
                label: 'Per day',
                value: formatMoney(Math.round(snapshot.totalMinor / Math.max(1, days.length)), trip.currency, { compact: true }),
              },
              { label: 'Expenses', value: String(expenses.length) },
            ].map((stat) => (
              <Card key={stat.label} className="px-3 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{stat.label}</p>
                <p className="mt-0.5 text-[17px] font-extrabold tabular-nums">{stat.value}</p>
              </Card>
            ))}
          </div>

          {review.length > 0 ? (
            <Card className="mt-3 border border-saffron/20 bg-saffron-soft">
              <p className="flex items-center gap-2 text-[14px] font-bold text-saffron">
                <AlertTriangle className="size-4" aria-hidden />
                {review.length === 1 ? '1 expense needs a look' : `${review.length} expenses need a look`}
              </p>
              <ul className="mt-2 grid gap-1">
                {review.slice(0, 3).map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      className="text-left text-[13px] text-ink-soft underline-offset-2 hover:underline"
                      onClick={() => openExpense(e)}
                    >
                      <span className="font-semibold">{e.title}:</span> {e.reviewReason}
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <SectionTitle
            action={
              expenses.length > 0 ? (
                <Link href={`/t/${tripId}/expenses`} className="flex items-center text-[13px] font-semibold text-brand">
                  See all <ChevronRight className="size-4" aria-hidden />
                </Link>
              ) : undefined
            }
          >
            Recent expenses
          </SectionTitle>
          {expenses.length === 0 ? (
            <EmptyState
              icon={<ReceiptText className="size-5" aria-hidden />}
              title="No expenses yet"
              body="Add the first one. It is split only between the people on the trip at that moment."
              action={
                !isClosed ? (
                  <Button size="sm" variant="accent" onClick={() => openExpense()}>
                    Add expense
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <Card className="divide-y divide-line overflow-hidden p-0">
              {expenses.slice(0, 5).map((e) => (
                <ExpenseRow key={e.id} expense={e} />
              ))}
            </Card>
          )}
        </>
      }
      side={
        <>
          <SectionTitle
            action={
              <Link href={`/t/${tripId}/route`} className="flex items-center text-[13px] font-semibold text-brand">
                Plan <ChevronRight className="size-4" aria-hidden />
              </Link>
            }
          >
            Route
          </SectionTitle>
          <Card>
            <ol className="no-scrollbar flex items-center gap-1 overflow-x-auto pb-1 xl:flex-wrap xl:gap-y-2 xl:overflow-visible">
              {stops.map((stop, i) => {
                const next = stops[i + 1];
                const mode = next ? legMode(stop.id, next.id) : null;
                return (
                  <li key={stop.id} className="flex shrink-0 items-center gap-1">
                    <span
                      className={cn(
                        'rounded-full px-3 py-1.5 text-[13px] font-semibold',
                        stop.pinned ? 'bg-ink text-white' : 'bg-brand-soft text-brand',
                      )}
                    >
                      {stop.name}
                    </span>
                    {next ? (
                      <span className="flex items-center text-[11px] font-semibold text-faint">
                        <span className="h-px w-3 bg-line" aria-hidden />
                        {mode ? <span style={{ color: MODE_INFO[mode].color }}>{MODE_INFO[mode].label.split(' ')[0]}</span> : null}
                        <span className="h-px w-3 bg-line" aria-hidden />
                      </span>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </Card>

          <SectionTitle>Activity</SectionTitle>
          <Card className="p-0">
            {snapshot.activity.length === 0 ? (
              <p className="flex items-center gap-2 p-4 text-sm text-muted">
                <Sparkles className="size-4" aria-hidden /> Changes from everyone will show up here live.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {snapshot.activity.slice(0, 8).map((item) => {
                  const actor = item.actorMemberId ? members.get(item.actorMemberId) : undefined;
                  return (
                    <li key={item.id} className="flex items-start gap-3 px-4 py-3">
                      {actor ? (
                        <Avatar name={actor.displayName} color={actor.color} size={28} />
                      ) : (
                        <span className="size-7 rounded-full bg-line" aria-hidden />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-[14px] leading-snug">{item.message}</p>
                        <p className="text-[12px] text-faint">{timeAgo(item.createdAt)}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </>
      }
    />
  );
}
