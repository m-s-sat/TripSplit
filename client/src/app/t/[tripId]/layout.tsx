'use client';

import { useParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { TripShell } from '@/components/trip/TripShell';

export default function TripLayout({ children }: { children: ReactNode }) {
  const params = useParams<{ tripId: string }>();
  return <TripShell tripId={params.tripId ?? ''}>{children}</TripShell>;
}
