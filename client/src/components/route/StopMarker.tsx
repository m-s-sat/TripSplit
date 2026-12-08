import { Flag, MapPin } from 'lucide-react';
import type { StopDto } from '@tripsplit/shared';
import { cn } from '@/lib/cn';

interface StopMarkerProps {
  stop: StopDto;
  index: number;
  hasNext: boolean;
}

export function StopMarker({ stop, index, hasNext }: StopMarkerProps) {
  return (
    <div className="flex w-8 shrink-0 flex-col items-center">
      <span
        className={cn(
          'mt-4 flex size-8 items-center justify-center rounded-full text-[12px] font-extrabold ring-4 ring-paper',
          stop.pinned ? 'bg-ink text-white' : 'bg-white text-ink shadow-[var(--shadow-card)]',
        )}
      >
        {stop.pinned === 'ORIGIN' ? (
          <MapPin className="size-4" aria-hidden />
        ) : stop.pinned === 'DESTINATION' ? (
          <Flag className="size-4" aria-hidden />
        ) : (
          index
        )}
      </span>
      {hasNext ? <span className="w-0.5 flex-1 bg-line" aria-hidden /> : null}
    </div>
  );
}
