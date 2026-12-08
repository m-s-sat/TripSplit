import { Route as RouteIcon } from 'lucide-react';
import { formatDuration } from '@tripsplit/shared';
import { Card } from '@/components/ui/bits';
import { formatKm } from './format';
import type { RouteTotals } from './plan';

interface RouteSummaryCardProps {
  from: string;
  to: string;
  stopCount: number;
  totals: RouteTotals;
}

export function RouteSummaryCard({ from, to, stopCount, totals }: RouteSummaryCardProps) {
  return (
    <Card className="mt-1 flex items-center gap-3">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
        <RouteIcon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold">
          {from} to {to}
        </p>
        <p className="text-[13px] text-muted">
          {stopCount} stops{totals.km > 0 ? ` · about ${formatKm(totals.km)}` : ''}
          {totals.minutes > 0 ? ` · ${formatDuration(totals.minutes)} on the move` : ''}
          {totals.partial && totals.km > 0 ? ' so far' : ''}
        </p>
      </div>
    </Card>
  );
}
