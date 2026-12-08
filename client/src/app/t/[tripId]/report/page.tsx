'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, Lock, LockOpen, Sparkles } from 'lucide-react';
import { CATEGORY_INFO, formatMoney } from '@tripsplit/shared';
import { DayBars, Donut } from '@/components/trip/charts';
import { SettlePlan } from '@/components/trip/SettlePlan';
import { useTripView } from '@/components/trip/TripContext';
import { Button } from '@/components/ui/Button';
import { Avatar, Card, Pill, SectionTitle, TwoColumn } from '@/components/ui/bits';
import { Sheet } from '@/components/ui/Sheet';
import { cn } from '@/lib/cn';
import { useTripMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { reportOf } from '@/lib/trip';

export default function ReportPage() {
  const { snapshot, members, me, isAdmin, isClosed, tripId } = useTripView();
  const { trip } = snapshot;
  const report = useMemo(() => reportOf(snapshot), [snapshot]);
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const close = useTripMutation(tripId, () => api.closeTrip(tripId), { success: 'Trip closed. Balances are locked.' });
  const reopen = useTripMutation(tripId, () => api.reopenTrip(tripId), { success: 'Trip reopened' });

  const saved = Math.max(0, report.pairwiseDebts - report.plan.length);

  const summary = () => {
    const lines = [
      `${trip.name}: ${formatMoney(report.totalMinor, trip.currency)} over ${report.dayCount} days`,
      ...snapshot.members.map((m) => {
        const row = report.members[m.id];
        return `${m.displayName}: paid ${formatMoney(row?.paid ?? 0, trip.currency)}, share ${formatMoney(row?.consumed ?? 0, trip.currency)}`;
      }),
      '',
      report.plan.length === 0 ? 'Everyone is settled.' : 'To settle up:',
      ...report.plan.map(
        (t) =>
          `${members.get(t.fromMemberId)?.displayName ?? 'Someone'} pays ${members.get(t.toMemberId)?.displayName ?? 'someone'} ${formatMoney(t.amountMinor, trip.currency)}`,
      ),
    ];
    return lines.join('\n');
  };

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(summary());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <TwoColumn
        main={
          <>
            <div className="mt-1 grid grid-cols-2 gap-2">
              <Card>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Total spent</p>
                <p className="mt-0.5 text-[22px] font-extrabold tabular-nums">{formatMoney(report.totalMinor, trip.currency)}</p>
                <p className="text-[12px] text-muted">{report.expenseCount} expenses</p>
              </Card>
              <Card>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Average per day</p>
                <p className="mt-0.5 text-[22px] font-extrabold tabular-nums">{formatMoney(report.avgPerDayMinor, trip.currency)}</p>
                <p className="text-[12px] text-muted">{report.dayCount} days</p>
              </Card>
            </div>

            <SectionTitle>Where the money went</SectionTitle>
            <Card>
              <Donut data={report.byCategory} currency={trip.currency} total={report.totalMinor} />
              {report.biggestCategory ? (
                <p className="mt-4 rounded-xl bg-paper px-3 py-2 text-[13px] text-ink-soft">
                  Biggest spend: <span className="font-semibold">{CATEGORY_INFO[report.biggestCategory].label}</span>
                </p>
              ) : null}
            </Card>

            <SectionTitle>Day by day</SectionTitle>
            <Card>
              <DayBars days={report.byDay} currency={trip.currency} />
            </Card>

            <SectionTitle>Who paid what</SectionTitle>
            <Card className="p-0">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="text-[11px] uppercase tracking-wide text-muted">
                    <th scope="col" className="px-4 pb-2 pt-3 font-semibold">
                      Person
                    </th>
                    <th scope="col" className="px-2 pb-2 pt-3 text-right font-semibold">
                      Paid
                    </th>
                    <th scope="col" className="px-2 pb-2 pt-3 text-right font-semibold">
                      Share
                    </th>
                    <th scope="col" className="px-4 pb-2 pt-3 text-right font-semibold">
                      Net
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {snapshot.members.map((m) => {
                    const row = report.members[m.id];
                    const net = row?.net ?? 0;
                    return (
                      <tr key={m.id}>
                        <td className="px-4 py-2.5">
                          <span className="flex items-center gap-2 font-semibold">
                            <Avatar name={m.displayName} color={m.color} size={24} />
                            {m.id === me.id ? 'You' : m.displayName}
                          </span>
                        </td>
                        <td className="px-2 py-2.5 text-right tabular-nums">
                          {formatMoney(row?.paid ?? 0, trip.currency, { compact: true })}
                        </td>
                        <td className="px-2 py-2.5 text-right tabular-nums">
                          {formatMoney(row?.consumed ?? 0, trip.currency, { compact: true })}
                        </td>
                        <td
                          className={cn(
                            'px-4 py-2.5 text-right font-bold tabular-nums',
                            net > 0 ? 'text-gets' : net < 0 ? 'text-owes' : 'text-muted',
                          )}
                        >
                          {net === 0 ? '0' : formatMoney(net, trip.currency, { signed: true, compact: true })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          </>
        }
        side={
          <>
            <SectionTitle>Final settlement</SectionTitle>
            {report.plan.length > 0 ? (
              <Card className="mb-2 flex items-start gap-3 bg-brand-soft shadow-none">
                <Sparkles className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                <p className="text-[13px] text-ink-soft">
                  Instead of <span className="font-bold text-ink">{report.pairwiseDebts}</span> separate debts between people, everyone
                  settles with{' '}
                  <span className="font-bold text-ink">
                    {report.plan.length} payment{report.plan.length === 1 ? '' : 's'}
                  </span>
                  {saved > 0 ? `, saving ${saved}` : ''}. {report.exact ? <Pill tone="brand">Proven minimum</Pill> : null}
                </p>
              </Card>
            ) : null}
            <SettlePlan plan={report.plan} />

            <div className="mt-6 grid gap-2">
              <Button variant="secondary" block onClick={copySummary}>
                {copied ? <Check className="size-4 text-gets" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                {copied ? 'Summary copied' : 'Copy summary for the group chat'}
              </Button>
              {isAdmin ? (
                isClosed ? (
                  <Button variant="ghost" block onClick={() => reopen.mutate(undefined)} loading={reopen.isPending}>
                    <LockOpen className="size-4" aria-hidden /> Reopen trip
                  </Button>
                ) : (
                  <Button variant="primary" block onClick={() => setConfirm(true)}>
                    <Lock className="size-4" aria-hidden /> Close trip and lock balances
                  </Button>
                )
              ) : null}
            </div>
          </>
        }
      />

      <Sheet
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Close this trip?"
        description="Nobody can add or edit expenses after this. You can still record payments by reopening, and admins can reopen any time."
        footer={
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setConfirm(false)}>
              Cancel
            </Button>
            <Button onClick={() => close.mutate(undefined, { onSuccess: () => setConfirm(false) })} loading={close.isPending}>
              Close trip
            </Button>
          </div>
        }
      >
        <p className="text-sm text-muted">
          Final total {formatMoney(report.totalMinor, trip.currency)}, settled in {report.plan.length} payment
          {report.plan.length === 1 ? '' : 's'}.
        </p>
      </Sheet>
    </>
  );
}
