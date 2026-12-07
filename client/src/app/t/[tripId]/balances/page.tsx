'use client';

import { useMemo, useState } from 'react';
import { History, Trash2 } from 'lucide-react';
import { balancesAt, buildTimeline, formatMoney, zonedTimeToIso } from '@tripsplit/shared';
import { SettlePlan } from '@/components/trip/SettlePlan';
import { useTripView } from '@/components/trip/TripContext';
import { Avatar, Card, SectionTitle, TwoColumn } from '@/components/ui/bits';
import { cn } from '@/lib/cn';
import { useTripMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { dayLabelOf, reportInputOf, todayIn, tripDays } from '@/lib/trip';

export default function BalancesPage() {
  const { snapshot, me, members, tripId, isClosed } = useTripView();
  const { trip } = snapshot;
  const days = useMemo(() => tripDays(trip), [trip]);
  const today = todayIn(trip.timezone);
  const lastDay = days.findIndex((d) => d.date === today);
  const [day, setDay] = useState(days.length);
  const removeTransfer = useTripMutation(tripId, (id: string) => api.deleteTransfer(tripId, id), { success: 'Payment removed' });

  const timeline = useMemo(() => buildTimeline(reportInputOf(snapshot)), [snapshot]);
  const atEnd = day >= days.length;
  const asOf = atEnd ? Number.POSITIVE_INFINITY : Date.parse(zonedTimeToIso(days[day - 1]?.date ?? trip.endDate, '23:59', trip.timezone));
  const balances = atEnd
    ? Object.fromEntries(snapshot.members.map((m) => [m.id, snapshot.ledger[m.id]?.net ?? 0]))
    : balancesAt(timeline, asOf);
  const maxAbs = Math.max(1, ...Object.values(balances).map((v) => Math.abs(v)));
  const sorted = [...snapshot.members].sort((a, b) => (balances[b.id] ?? 0) - (balances[a.id] ?? 0));

  return (
    <TwoColumn
      main={
        <>
          <Card className="mt-1">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-[14px] font-bold">
                <History className="size-4 text-brand" aria-hidden />
                {atEnd ? 'Balances right now' : `Balances at the end of Day ${day}`}
              </p>
              {!atEnd ? (
                <button type="button" className="text-[13px] font-semibold text-brand" onClick={() => setDay(days.length)}>
                  Now
                </button>
              ) : null}
            </div>
            <input
              type="range"
              min={1}
              max={days.length}
              value={Math.min(day, days.length)}
              onChange={(e) => setDay(Number(e.target.value))}
              aria-label="Show balances as of trip day"
              aria-valuetext={atEnd ? 'Now' : `Day ${day}`}
              className="mt-3 w-full accent-[var(--color-brand)]"
            />
            <div className="mt-1 flex justify-between text-[11px] font-semibold text-faint">
              <span>Day 1</span>
              {lastDay > 0 && lastDay < days.length - 1 ? <span>Today is Day {lastDay + 1}</span> : null}
              <span>Day {days.length}</span>
            </div>

            <ul className="mt-4 grid gap-3">
              {sorted.map((m) => {
                const value = balances[m.id] ?? 0;
                const width = `${Math.round((Math.abs(value) / maxAbs) * 50)}%`;
                return (
                  <li key={m.id} className="flex items-center gap-3">
                    <Avatar name={m.displayName} color={m.color} size={30} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[14px] font-semibold">{m.id === me.id ? 'You' : m.displayName}</span>
                        <span
                          className={cn(
                            'text-[14px] font-bold tabular-nums',
                            value > 0 ? 'text-gets' : value < 0 ? 'text-owes' : 'text-muted',
                          )}
                        >
                          {value === 0 ? 'settled' : formatMoney(value, trip.currency, { signed: true })}
                        </span>
                      </div>
                      <div className="relative mt-1.5 h-2 rounded-full bg-ink/5" aria-hidden>
                        <span className="absolute inset-y-0 left-1/2 w-px bg-line" />
                        <span
                          className={cn(
                            'absolute inset-y-0 rounded-full transition-all duration-300',
                            value >= 0 ? 'left-1/2 bg-gets' : 'right-1/2 bg-owes',
                          )}
                          style={{ width }}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        </>
      }
      side={
        <>
          <SectionTitle>
            {snapshot.plan.length > 0
              ? `Settle up in ${snapshot.plan.length} payment${snapshot.plan.length === 1 ? '' : 's'}`
              : 'Settle up'}
          </SectionTitle>
          <SettlePlan plan={snapshot.plan} />

          {snapshot.transfers.length > 0 ? (
            <>
              <SectionTitle>Payments made</SectionTitle>
              <Card className="divide-y divide-line p-0">
                {snapshot.transfers.map((t) => (
                  <div key={t.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px]">
                        <span className="font-semibold">{members.get(t.fromMemberId)?.displayName ?? 'Someone'}</span>
                        <span className="text-muted"> paid </span>
                        <span className="font-semibold">{members.get(t.toMemberId)?.displayName ?? 'someone'}</span>
                      </p>
                      <p className="text-[12px] text-faint">
                        {t.method === 'UPI' ? 'UPI' : t.method === 'CASH' ? 'Cash' : 'Other'} · {dayLabelOf(t.paidAt, trip)}
                      </p>
                    </div>
                    <span className="text-[15px] font-bold tabular-nums">{formatMoney(t.amountMinor, trip.currency)}</span>
                    {!isClosed ? (
                      <button
                        type="button"
                        aria-label="Remove payment"
                        onClick={() => removeTransfer.mutate(t.id)}
                        className="rounded-lg p-2 text-faint hover:bg-owes-soft hover:text-owes"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    ) : null}
                  </div>
                ))}
              </Card>
            </>
          ) : null}
        </>
      }
    />
  );
}
