'use client';

import { EyeOff, Trash2 } from 'lucide-react';
import type { TripHistoryDto } from '@tripsplit/shared';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { deleteCopy } from './history';

interface DeleteTripSheetProps {
  trip: TripHistoryDto | null;
  pending: boolean;
  onCancel: () => void;
  onConfirm: (trip: TripHistoryDto) => void;
}

const DELETE_POINTS = [
  'Every member loses the route, expenses, payments and report.',
  'Nobody can open the trip or its invite link again.',
];

const HIDE_POINTS = [
  'The trip disappears from your trips and history.',
  'Your balance and past payments stay on record for the rest of the group.',
];

export function DeleteTripSheet({ trip, pending, onCancel, onConfirm }: DeleteTripSheetProps) {
  const copy = trip ? deleteCopy(trip) : null;
  const deleting = trip?.deleteMode === 'DELETE';
  const Icon = deleting ? Trash2 : EyeOff;

  return (
    <Sheet
      open={trip !== null}
      onClose={onCancel}
      title={copy?.title ?? 'Remove trip'}
      description={copy?.description}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:grid sm:grid-cols-2">
          <Button variant="secondary" onClick={onCancel}>
            Keep it
          </Button>
          <Button variant="danger" loading={pending} onClick={() => trip && onConfirm(trip)}>
            <Icon className="size-4" aria-hidden />
            {copy?.confirm ?? 'Remove'}
          </Button>
        </div>
      }
    >
      <ul className="grid gap-2 rounded-[22px] bg-white p-4 text-sm text-ink-soft shadow-[var(--shadow-card)]">
        {(deleting ? DELETE_POINTS : HIDE_POINTS).map((point) => (
          <li key={point} className="flex items-start gap-2">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ink-soft" aria-hidden />
            {point}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
