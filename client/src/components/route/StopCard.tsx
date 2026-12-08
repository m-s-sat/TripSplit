import type { ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { formatMoney, type StopDto } from '@tripsplit/shared';
import { Card, Pill } from '@/components/ui/bits';

export interface StopDetails {
  label: string;
  timing: string;
  spent: number;
  twin: StopDto | undefined;
  warning: string | undefined;
}

interface StopCardProps {
  stop: StopDto;
  details: StopDetails;
  currency: string;
  actions: ReactNode;
}

export function StopCard({ stop, details, currency, actions }: StopCardProps) {
  const { label, timing, spent, twin, warning } = details;
  return (
    <Card className="px-4 py-3">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-wide text-faint">{label}</p>
          <p className="truncate text-[16px] font-bold">{stop.name}</p>
        </div>
        {actions}
      </div>
      {timing ? <p className="mt-1 text-[13px] text-muted">{timing}</p> : null}
      {stop.notes ? <p className="mt-1 text-[13px] text-ink-soft">{stop.notes}</p> : null}
      {spent > 0 || twin || warning ? (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {spent > 0 ? <Pill>{formatMoney(spent, currency)} spent here</Pill> : null}
          {twin ? <Pill tone="brand">Same place as {twin.name}</Pill> : null}
          {warning ? (
            <Pill tone="warn">
              <AlertTriangle className="size-3.5" aria-hidden /> {warning}
            </Pill>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
