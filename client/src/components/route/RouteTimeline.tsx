'use client';

import type { StopDto, TravelMode, TripDto } from '@tripsplit/shared';
import { stopLabelOf, stopTimingOf } from './format';
import { LegRow } from './LegRow';
import { isMovable, type SlotView } from './plan';
import { RouteStopItem } from './RouteStopItem';
import { StopActions } from './StopActions';
import type { StopMove } from './useRouteMutations';
import type { RoutePlan } from './useRoutePlan';

interface RouteTimelineProps {
  plan: RoutePlan;
  trip: TripDto;
  readOnly: boolean;
  isLegPending: (slot: SlotView) => boolean;
  onMove: (move: StopMove) => void;
  onEdit: (stop: StopDto) => void;
  onRemove: (stop: StopDto) => void;
  onPickMode: (slot: SlotView, mode: TravelMode) => void;
  onInsert: (slot: SlotView) => void;
}

export function RouteTimeline({ plan, trip, readOnly, isLegPending, onMove, onEdit, onRemove, onPickMode, onInsert }: RouteTimelineProps) {
  const { stops, slots, spentAt, twins, warnings } = plan;
  return (
    <ol className="relative mt-5">
      {stops.map((stop, index) => {
        const slot = slots[index];
        const prev = stops[index - 1];
        const next = stops[index + 1];
        const canUp = isMovable(stop) && isMovable(prev);
        const canDown = isMovable(stop) && isMovable(next);
        const details = {
          label: stopLabelOf(stop, index),
          timing: stopTimingOf(stop, trip),
          spent: spentAt.get(stop.id) ?? 0,
          twin: twins.get(stop.id),
          warning: warnings.get(stop.id),
        };
        return (
          <RouteStopItem
            key={stop.id}
            stop={stop}
            index={index}
            hasNext={next !== undefined}
            details={details}
            currency={trip.currency}
            actions={
              readOnly ? null : (
                <StopActions
                  stop={stop}
                  onMoveUp={canUp ? () => onMove({ stopId: stop.id, afterStopId: stops[index - 2].id }) : null}
                  onMoveDown={canDown ? () => onMove({ stopId: stop.id, afterStopId: next.id }) : null}
                  onEdit={() => onEdit(stop)}
                  onRemove={() => onRemove(stop)}
                />
              )
            }
          >
            {slot ? (
              <LegRow
                slot={slot}
                disabled={readOnly}
                pending={isLegPending(slot)}
                onPick={(mode) => onPickMode(slot, mode)}
                onAdd={() => onInsert(slot)}
              />
            ) : null}
          </RouteStopItem>
        );
      })}
    </ol>
  );
}
