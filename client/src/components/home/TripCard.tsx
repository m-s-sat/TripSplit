import Link from 'next/link';
import { ArrowRight, CalendarDays } from 'lucide-react';
import { formatDateShort, formatMoney, type TripSummaryDto } from '@tripsplit/shared';
import { Card, Pill } from '@/components/ui/bits';

interface TripCardProps {
  trip: TripSummaryDto;
}

interface TripBalanceProps {
  net: number;
  currency: string;
}

function TripBalance({ net, currency }: TripBalanceProps) {
  if (net === 0) return <Pill>You are settled</Pill>;
  if (net > 0) return <Pill tone="gets">You get back {formatMoney(net, currency)}</Pill>;
  return <Pill tone="owes">You owe {formatMoney(-net, currency)}</Pill>;
}

export function TripCard({ trip }: TripCardProps) {
  return (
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
          <TripBalance net={trip.myNet} currency={trip.currency} />
        </div>
      </Card>
    </Link>
  );
}
