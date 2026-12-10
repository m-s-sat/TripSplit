'use client';

import Link from 'next/link';
import { Lock, SearchX } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Main } from '@/components/ui/Landmarks';
import { EmptyState, Skeleton } from '@/components/ui/bits';
import { errorMessage } from '@/lib/api';

interface TripLoadErrorProps {
  error: unknown;
  onRetry: () => void;
}

export function ShellSkeleton() {
  return (
    <Main className="mx-auto w-full max-w-lg px-4 pt-6 sm:max-w-2xl lg:max-w-3xl lg:pt-12 xl:max-w-5xl">
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="mt-2 h-4 w-1/2" />
      <Skeleton className="mt-6 h-40" />
      <Skeleton className="mt-3 h-24" />
      <Skeleton className="mt-3 h-24" />
    </Main>
  );
}

export const TRIP_LOCKED_BODY = 'Open the invite link from your group to join, or start your own trip.';

export function TripLocked({ message }: { message?: string }) {
  return (
    <Main className="mx-auto w-full max-w-lg px-4 pt-10">
      <EmptyState
        titleAs="h1"
        icon={<Lock className="size-5" aria-hidden />}
        title="This trip is private"
        body={message ?? TRIP_LOCKED_BODY}
        action={
          <Link href="/" className="text-sm font-semibold text-brand">
            Go home
          </Link>
        }
      />
    </Main>
  );
}

export function TripLoadError({ error, onRetry }: TripLoadErrorProps) {
  return (
    <Main className="mx-auto w-full max-w-lg px-4 pt-10">
      <EmptyState
        titleAs="h1"
        icon={<SearchX className="size-5" aria-hidden />}
        title="Could not open this trip"
        body={errorMessage(error)}
        action={
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        }
      />
    </Main>
  );
}
