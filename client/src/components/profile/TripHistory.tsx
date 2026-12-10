'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import { Clock, Info, MapPinned, Plus } from 'lucide-react';
import type { TripHistoryDto } from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/bits';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/api';
import { browserTimeZone } from '@/lib/forms';
import { useDeleteTrip, useTripHistory } from '@/lib/queries';
import { todayIn } from '@/lib/trip';
import { DeleteTripSheet } from './DeleteTripSheet';
import { HistoryCard } from './HistoryCard';
import { RETENTION_NOTE, deleteDoneMessage, groupHistory, historyAnnouncement } from './history';

interface HistoryGroupProps {
  title: string;
  trips: TripHistoryDto[];
  past: boolean;
  onDelete: (trip: TripHistoryDto) => void;
}

function HistoryGroup({ title, trips, past, onDelete }: HistoryGroupProps) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className="mt-6 first:mt-0">
      <h3 id={headingId} className="mb-2 px-1 text-[13px] font-bold uppercase tracking-[0.08em] text-muted">
        {title} <span className="font-semibold normal-case tracking-normal">({trips.length})</span>
      </h3>
      <ul className="grid gap-3 md:grid-cols-2">
        {trips.map((trip) => (
          <li key={trip.id}>
            <HistoryCard trip={trip} past={past} onDelete={onDelete} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function HistorySkeleton() {
  return (
    <div className="grid gap-3 md:grid-cols-2" aria-hidden>
      <Skeleton className="h-52" />
      <Skeleton className="h-52" />
    </div>
  );
}

export function TripHistory() {
  const history = useTripHistory();
  const remove = useDeleteTrip();
  const toast = useToast();
  const headingId = useId();
  const [today] = useState(() => todayIn(browserTimeZone()));
  const [target, setTarget] = useState<TripHistoryDto | null>(null);
  const trips = history.data ?? [];
  const groups = groupHistory(trips, today);
  const announcement = historyAnnouncement(history.status, trips.length);

  const confirm = (trip: TripHistoryDto) => {
    remove.mutate(trip.id, {
      onSuccess: (result) => toast.show(deleteDoneMessage(result, trip.name)),
      onError: (error) => toast.error(errorMessage(error)),
      onSettled: () => setTarget(null),
    });
  };

  return (
    <section aria-labelledby={headingId} aria-busy={history.isPending || undefined}>
      <h2 id={headingId} className="px-1 text-[20px] font-extrabold tracking-tight">
        Trip history
      </h2>
      <p className="mb-4 mt-2 flex items-start gap-2 rounded-2xl bg-saffron-soft px-3.5 py-2.5 text-[13px] text-ink-soft">
        <Info className="mt-0.5 size-4 shrink-0 text-saffron" aria-hidden />
        {RETENTION_NOTE}
      </p>
      <p role="status" className="sr-only">
        {announcement}
      </p>

      {history.isPending ? (
        <HistorySkeleton />
      ) : history.isError ? (
        <EmptyState
          icon={<Clock className="size-5" aria-hidden />}
          title="Could not load your trips"
          body={errorMessage(history.error)}
          action={
            <Button variant="secondary" size="sm" onClick={() => void history.refetch()}>
              Try again
            </Button>
          }
        />
      ) : trips.length === 0 ? (
        <EmptyState
          icon={<MapPinned className="size-5" aria-hidden />}
          title="No trips yet"
          body="Trips you start or join show up here, with your balance in each one."
          action={
            <Link href="/new" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-semibold text-white">
              <Plus className="size-4" aria-hidden /> Start a trip
            </Link>
          }
        />
      ) : (
        <>
          {groups.current.length > 0 ? (
            <HistoryGroup title="Current and upcoming" trips={groups.current} past={false} onDelete={setTarget} />
          ) : null}
          {groups.past.length > 0 ? <HistoryGroup title="Past trips" trips={groups.past} past onDelete={setTarget} /> : null}
        </>
      )}

      <DeleteTripSheet trip={target} pending={remove.isPending} onCancel={() => setTarget(null)} onConfirm={confirm} />
    </section>
  );
}
