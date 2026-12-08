'use client';

import { useState } from 'react';
import type { StopDto } from '@tripsplit/shared';
import { OptimiseBanner } from '@/components/route/OptimiseBanner';
import { RemoveStopSheet } from '@/components/route/RemoveStopSheet';
import { RouteSummaryCard } from '@/components/route/RouteSummaryCard';
import { RouteTimeline } from '@/components/route/RouteTimeline';
import { useRouteMutations } from '@/components/route/useRouteMutations';
import { useRoutePlan } from '@/components/route/useRoutePlan';
import { StopSheet, type StopTarget } from '@/components/trip/StopSheet';
import { useTripView } from '@/components/trip/TripContext';
import { TwoColumn } from '@/components/ui/bits';

export default function RoutePage() {
  const { snapshot, tripId, isClosed } = useTripView();
  const { trip } = snapshot;
  const [target, setTarget] = useState<StopTarget | null>(null);
  const [removing, setRemoving] = useState<StopDto | null>(null);
  const plan = useRoutePlan(snapshot);
  const { suggestion } = plan;
  const { setLeg, move, remove, reorder } = useRouteMutations(tripId);

  return (
    <>
      <TwoColumn
        sideFirst
        sticky
        side={
          <>
            <RouteSummaryCard from={trip.originLabel} to={trip.destinationLabel} stopCount={plan.stops.length} totals={plan.totals} />
            {suggestion && !isClosed ? (
              <OptimiseBanner suggestion={suggestion} pending={reorder.isPending} onApply={() => reorder.mutate(suggestion.middle)} />
            ) : null}
          </>
        }
        main={
          <RouteTimeline
            plan={plan}
            trip={trip}
            readOnly={isClosed}
            isLegPending={(slot) =>
              setLeg.isPending && setLeg.variables?.fromStopId === slot.from.id && setLeg.variables.toStopId === slot.to.id
            }
            onMove={(input) => move.mutate(input)}
            onEdit={(stop) => setTarget({ stop, afterStopId: null, beforeStopId: null })}
            onRemove={(stop) => setRemoving(stop)}
            onPickMode={(slot, mode) => setLeg.mutate({ fromStopId: slot.from.id, toStopId: slot.to.id, mode })}
            onInsert={(slot) => setTarget({ stop: null, afterStopId: slot.from.id, beforeStopId: slot.to.id })}
          />
        }
      />

      <StopSheet target={target} onClose={() => setTarget(null)} />

      <RemoveStopSheet
        stop={removing}
        pending={remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={(stop) => remove.mutate(stop.id, { onSuccess: () => setRemoving(null) })}
      />
    </>
  );
}
