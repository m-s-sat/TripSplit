'use client';

import type { StopDto } from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';

interface RemoveStopSheetProps {
  stop: StopDto | null;
  pending: boolean;
  onCancel: () => void;
  onConfirm: (stop: StopDto) => void;
}

export function RemoveStopSheet({ stop, pending, onCancel, onConfirm }: RemoveStopSheetProps) {
  return (
    <Sheet
      open={stop !== null}
      onClose={onCancel}
      title={stop ? `Remove ${stop.name}?` : 'Remove stop'}
      description="The legs on either side join up. Expenses tagged to this stop stay in the trip."
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={onCancel}>
            Keep it
          </Button>
          <Button variant="danger" loading={pending} onClick={() => stop && onConfirm(stop)}>
            Remove
          </Button>
        </div>
      }
    >
      <p className="text-sm text-muted">Anyone in the trip can add it back later.</p>
    </Sheet>
  );
}
