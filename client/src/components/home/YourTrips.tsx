'use client';

import Link from 'next/link';
import { Clock, MapPinned, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState, SectionTitle, Skeleton } from '@/components/ui/bits';
import { errorMessage } from '@/lib/api';
import { useMyTrips } from '@/lib/queries';
import { TripCard } from './TripCard';

export function YourTrips() {
  const trips = useMyTrips();
  const list = trips.data ?? [];
  const hasTrips = list.length > 0;

  return (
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
              <TripCard trip={trip} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<MapPinned className="size-5" aria-hidden />}
          title="No trips yet"
          body="Start a trip and share the invite link, or try the demo to see how it works."
          action={
            <Link href="/new" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-semibold text-white">
              <Plus className="size-4" aria-hidden /> Start a trip
            </Link>
          }
        />
      )}
    </>
  );
}
