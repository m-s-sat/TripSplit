import { Lock, WifiOff } from 'lucide-react';
import { Pill } from '@/components/ui/bits';

interface StatusPillsProps {
  connected: boolean;
  closed: boolean;
  demo: boolean;
}

export function StatusPills({ connected, closed, demo }: StatusPillsProps) {
  return (
    <>
      {!connected ? (
        <Pill tone="warn">
          <WifiOff className="size-3" aria-hidden /> Reconnecting
        </Pill>
      ) : null}
      {closed ? (
        <Pill>
          <Lock className="size-3" aria-hidden /> Closed
        </Pill>
      ) : null}
      {demo ? <Pill tone="warn">Demo</Pill> : null}
    </>
  );
}
