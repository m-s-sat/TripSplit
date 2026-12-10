'use client';

import { ArrowRight, CheckCircle2, PartyPopper, Smartphone } from 'lucide-react';
import { formatMoney, type PlannedTransfer } from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { Avatar, Card } from '@/components/ui/bits';
import { isExited } from '@/lib/exit';
import { useTripMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { upiLink } from '@/lib/trip';
import { useTripView } from './TripContext';

export function SettlePlan({ plan }: { plan: PlannedTransfer[] }) {
  const { snapshot, members, me, tripId, isClosed } = useTripView();
  const { trip } = snapshot;
  const record = useTripMutation(tripId, (t: PlannedTransfer) => api.recordTransfer(tripId, { ...t, method: 'UPI' }), {
    success: 'Payment recorded',
  });

  if (plan.length === 0) {
    return (
      <Card className="flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-gets-soft text-gets">
          <PartyPopper className="size-5" aria-hidden />
        </span>
        <div>
          <p className="font-bold">Everyone is settled</p>
          <p className="text-sm text-muted">No payments needed. Nice trip.</p>
        </div>
      </Card>
    );
  }

  return (
    <ul className="grid gap-2">
      {plan.map((t) => {
        const from = members.get(t.fromMemberId);
        const to = members.get(t.toMemberId);
        if (!from || !to || isExited(from) || isExited(to)) return null;
        const link = trip.currency === 'INR' && t.fromMemberId === me.id ? upiLink(to, t.amountMinor, `TripSplit ${trip.name}`) : null;
        const involved = t.fromMemberId === me.id || t.toMemberId === me.id;
        return (
          <li key={`${t.fromMemberId}-${t.toMemberId}`}>
            <Card className={involved ? 'ring-2 ring-brand/15' : undefined}>
              <div className="flex items-center gap-3">
                <Avatar name={from.displayName} color={from.color} />
                <ArrowRight className="size-4 text-faint" aria-hidden />
                <Avatar name={to.displayName} color={to.color} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px]">
                    <span className="font-bold">{from.id === me.id ? 'You' : from.displayName}</span>
                    <span className="text-muted"> pay{from.id === me.id ? '' : 's'} </span>
                    <span className="font-bold">{to.id === me.id ? 'you' : to.displayName}</span>
                  </p>
                  <p className="text-[18px] font-extrabold tabular-nums">{formatMoney(t.amountMinor, trip.currency)}</p>
                </div>
              </div>
              {!isClosed ? (
                <div className="mt-3 flex gap-2">
                  {link ? (
                    <a
                      href={link}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink text-sm font-semibold text-white"
                    >
                      <Smartphone className="size-4" aria-hidden /> Pay with UPI
                    </a>
                  ) : null}
                  <Button
                    size="sm"
                    variant={link ? 'secondary' : 'primary'}
                    className="flex-1"
                    loading={record.isPending && record.variables === t}
                    onClick={() => record.mutate(t)}
                  >
                    <CheckCircle2 className="size-4" aria-hidden /> Mark as paid
                  </Button>
                </div>
              ) : null}
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
