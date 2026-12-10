import Link from 'next/link';
import { useId } from 'react';
import { ArrowRight, CalendarDays, Clock, EyeOff, Trash2 } from 'lucide-react';
import { formatMoney, type TripHistoryDto } from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { Pill } from '@/components/ui/bits';
import { peopleCount } from '@/lib/search';
import { balanceWords, deleteCopy, formatDateRange, formatLongDate, roleLabel } from './history';

interface HistoryCardProps {
  trip: TripHistoryDto;
  past: boolean;
  onDelete: (trip: TripHistoryDto) => void;
}

export function HistoryCard({ trip, past, onDelete }: HistoryCardProps) {
  const reasonId = useId();
  const balance = balanceWords(trip.myNet, trip.currency);
  const copy = deleteCopy(trip);
  const blockedReason = trip.canDelete ? null : (trip.deleteBlockedReason ?? 'You cannot remove this trip yet.');
  const ActionIcon = trip.deleteMode === 'DELETE' ? Trash2 : EyeOff;

  return (
    <article className="relative h-full rounded-[22px] bg-card p-4 shadow-[var(--shadow-card)] transition hover:shadow-[0_12px_32px_rgb(15_18_38/0.10)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="truncate text-[17px] font-bold">
            <Link
              href={`/t/${trip.id}`}
              className="rounded-md after:absolute after:inset-0 after:rounded-[22px] after:content-[''] hover:text-brand"
            >
              {trip.name}
            </Link>
          </h4>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-muted">
            {trip.originLabel}
            <ArrowRight className="size-3.5" aria-hidden />
            <span className="sr-only">to </span>
            {trip.destinationLabel}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
          <Pill tone={trip.role === 'ADMIN' ? 'brand' : 'neutral'}>{roleLabel(trip.role)}</Pill>
          {trip.status === 'CLOSED' ? <Pill>Closed</Pill> : null}
        </div>
      </div>

      <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-muted">
        <CalendarDays className="size-3.5" aria-hidden />
        {formatDateRange(trip.startDate, trip.endDate)}
        <span aria-hidden>·</span>
        {peopleCount(trip.memberCount)}
        <span aria-hidden>·</span>
        <span>
          Total <span className="font-semibold text-ink">{formatMoney(trip.totalMinor, trip.currency)}</span>
        </span>
      </p>

      <div className="mt-3">
        <Pill tone={balance.tone}>{balance.text}</Pill>
      </div>

      {past ? (
        <p className="mt-3 flex items-center gap-1.5 text-[12px] text-muted">
          <Clock className="size-3.5 shrink-0" aria-hidden />
          Deletes automatically on {formatLongDate(trip.deletesOn)}
        </p>
      ) : null}

      <div className="relative z-10 mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-3">
        <Button
          size="sm"
          variant="danger"
          aria-disabled={blockedReason ? true : undefined}
          aria-describedby={blockedReason ? reasonId : undefined}
          onClick={blockedReason ? undefined : () => onDelete(trip)}
          className="shrink-0 aria-disabled:cursor-not-allowed aria-disabled:bg-ink/5 aria-disabled:text-muted aria-disabled:hover:bg-ink/5 aria-disabled:active:scale-100"
        >
          <ActionIcon className="size-4" aria-hidden />
          {copy.action}
        </Button>
        {blockedReason ? (
          <p id={reasonId} className="min-w-0 flex-1 basis-48 text-[12px] text-muted">
            {blockedReason}
          </p>
        ) : null}
      </div>
    </article>
  );
}
