import type { ReactNode } from 'react';
import type { StopDto } from '@tripsplit/shared';
import { StopCard, type StopDetails } from './StopCard';
import { StopMarker } from './StopMarker';

interface RouteStopItemProps {
  stop: StopDto;
  index: number;
  hasNext: boolean;
  details: StopDetails;
  currency: string;
  actions: ReactNode;
  children: ReactNode;
}

export function RouteStopItem({ stop, index, hasNext, details, currency, actions, children }: RouteStopItemProps) {
  return (
    <li className="relative">
      <div className="flex gap-3">
        <StopMarker stop={stop} index={index} hasNext={hasNext} />
        <div className="min-w-0 flex-1 pb-2">
          <StopCard stop={stop} details={details} currency={currency} actions={actions} />
          {children}
        </div>
      </div>
    </li>
  );
}
