'use client';

import { ChevronDown, ChevronUp, Pencil, Trash2 } from 'lucide-react';
import type { StopDto } from '@tripsplit/shared';
import { IconButton } from './IconButton';

interface StopActionsProps {
  stop: StopDto;
  onMoveUp: (() => void) | null;
  onMoveDown: (() => void) | null;
  onEdit: () => void;
  onRemove: () => void;
}

export function StopActions({ stop, onMoveUp, onMoveDown, onEdit, onRemove }: StopActionsProps) {
  return (
    <div className="-mr-2 flex items-center">
      {onMoveUp ? (
        <IconButton label={`Move ${stop.name} earlier`} onClick={onMoveUp}>
          <ChevronUp className="size-4" aria-hidden />
        </IconButton>
      ) : null}
      {onMoveDown ? (
        <IconButton label={`Move ${stop.name} later`} onClick={onMoveDown}>
          <ChevronDown className="size-4" aria-hidden />
        </IconButton>
      ) : null}
      <IconButton label={`Edit ${stop.name}`} onClick={onEdit}>
        <Pencil className="size-4" aria-hidden />
      </IconButton>
      {stop.pinned === null ? (
        <IconButton label={`Remove ${stop.name}`} onClick={onRemove} danger>
          <Trash2 className="size-4" aria-hidden />
        </IconButton>
      ) : null}
    </div>
  );
}
