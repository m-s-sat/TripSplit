'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/bits';
import { Sheet } from '@/components/ui/Sheet';
import { useToast } from '@/components/ui/Toast';
import { errorMessage } from '@/lib/api';
import { EXIT_POINTS, exitBlockReason, exitDoneMessage } from '@/lib/exit';
import { useExitTrip } from '@/lib/queries';
import { useTripView } from './TripContext';

interface ExitTripSheetProps {
  open: boolean;
  tripName: string;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ExitPoints() {
  return (
    <ul className="grid gap-2 rounded-[22px] bg-white p-4 text-sm text-ink-soft shadow-[var(--shadow-card)]">
      {EXIT_POINTS.map((point) => (
        <li key={point} className="flex items-start gap-2">
          <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ink-soft" aria-hidden />
          {point}
        </li>
      ))}
    </ul>
  );
}

function ExitTripSheet({ open, tripName, pending, onCancel, onConfirm }: ExitTripSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onCancel}
      title={`Exit ${tripName}?`}
      description="Everyone else keeps the trip, its expenses and balances."
      footer={
        <div className="flex flex-col-reverse gap-2 sm:grid sm:grid-cols-2">
          <Button variant="secondary" onClick={onCancel}>
            Stay on the trip
          </Button>
          <Button variant="danger" loading={pending} onClick={onConfirm}>
            {pending ? null : <LogOut className="size-4" aria-hidden />}
            Exit trip
          </Button>
        </div>
      }
    >
      <ExitPoints />
    </Sheet>
  );
}

export function ExitTripCard() {
  const { tripId, snapshot, me } = useTripView();
  const router = useRouter();
  const toast = useToast();
  const exit = useExitTrip();
  const [confirming, setConfirming] = useState(false);
  if (snapshot.trip.isDemo) return null;
  const blocked = exitBlockReason(snapshot, me.id);
  const name = snapshot.trip.name;

  const confirm = () =>
    exit.mutate(tripId, {
      onSuccess: () => {
        setConfirming(false);
        toast.show(exitDoneMessage(name));
        router.replace('/');
      },
      onError: (error) => toast.error(errorMessage(error)),
    });

  return (
    <Card className="mt-6">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-ink/5 text-ink-soft" aria-hidden>
          <LogOut className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold">Exit this trip</p>
          <p id={`${tripId}-exit-note`} className="mt-0.5 text-[13px] text-muted">
            {blocked ?? 'You are settled, so you can leave whenever you like. Your past expenses stay with the group.'}
          </p>
        </div>
      </div>
      <Button
        variant="danger"
        size="sm"
        block
        className="mt-3"
        disabled={blocked !== null}
        aria-describedby={`${tripId}-exit-note`}
        onClick={() => setConfirming(true)}
      >
        <LogOut className="size-4" aria-hidden />
        Exit trip
      </Button>
      <ExitTripSheet open={confirming} tripName={name} pending={exit.isPending} onCancel={() => setConfirming(false)} onConfirm={confirm} />
    </Card>
  );
}
