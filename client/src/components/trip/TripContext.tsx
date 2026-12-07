'use client';

import { createContext, useContext } from 'react';
import type { ExpenseDto, MemberDto, TripSnapshot } from '@tripsplit/shared';

export interface TripView {
  tripId: string;
  snapshot: TripSnapshot;
  members: Map<string, MemberDto>;
  me: MemberDto;
  isAdmin: boolean;
  isClosed: boolean;
  online: ReadonlySet<string>;
  currency: string;
  openExpense: (expense?: ExpenseDto) => void;
  openInvite: () => void;
}

export const TripContext = createContext<TripView | null>(null);

export function useTripView(): TripView {
  const view = useContext(TripContext);
  if (!view) throw new Error('useTripView must be used inside a trip');
  return view;
}
