'use client';

import { useMemo, useState, type ReactNode } from 'react';
import {
  AlertTriangle,
  Bike,
  Bus,
  Car,
  ChevronDown,
  ChevronUp,
  Flag,
  Footprints,
  MapPin,
  Pencil,
  Plane,
  Plus,
  Route as RouteIcon,
  Sparkles,
  TrainFront,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import {
  MODE_INFO,
  TRAVEL_MODES,
  deriveLegs,
  estimateMinutes,
  formatDuration,
  formatMoney,
  groupPlaces,
  itineraryWarnings,
  localTimeOf,
  optimiseOrder,
  roadKm,
  sortStops,
  suggestMode,
  type StopDto,
  type TravelMode,
} from '@tripsplit/shared';
import { StopSheet, type StopTarget } from '@/components/trip/StopSheet';
import { useTripView } from '@/components/trip/TripContext';
import { Button } from '@/components/ui/Button';
import { Card, Pill, TwoColumn } from '@/components/ui/bits';
import { Sheet } from '@/components/ui/Sheet';
import { cn } from '@/lib/cn';
import { useTripMutation } from '@/lib/queries';
import { api } from '@/lib/session';
import { dayLabelOf } from '@/lib/trip';

const MODE_ICONS: Record<TravelMode, LucideIcon> = {
  CAR: Car,
  BUS: Bus,
  TRAIN: TrainFront,
  FLIGHT: Plane,
  BIKE: Bike,
  WALK: Footprints,
};

interface SlotView {
  from: StopDto;
  to: StopDto;
  mode: TravelMode;
  saved: boolean;
  km: number | null;
  minutes: number | null;
}

function hasCoords(stop: StopDto): stop is StopDto & { lat: number; lng: number } {
  return stop.lat !== null && stop.lng !== null;
}

export default function RoutePage() {
  const { snapshot, tripId, isClosed } = useTripView();
  const { trip } = snapshot;
  const [target, setTarget] = useState<StopTarget | null>(null);
  const [removing, setRemoving] = useState<StopDto | null>(null);

  const stops = useMemo(() => sortStops(snapshot.stops), [snapshot.stops]);

  const slots = useMemo<SlotView[]>(
    () =>
      deriveLegs(stops, snapshot.legs).map(({ from, to, leg }) => {
        const km = hasCoords(from) && hasCoords(to) ? roadKm(from, to) : null;
        const mode = leg?.mode ?? (km !== null ? suggestMode(km) : 'CAR');
        return { from, to, mode, saved: leg !== null, km, minutes: km !== null ? estimateMinutes(km, mode) : null };
      }),
    [stops, snapshot.legs],
  );

  const warnings = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of itineraryWarnings(slots)) map.set(w.toStopId, w.message);
    return map;
  }, [slots]);

  const sameAs = useMemo(() => {
    const groups = groupPlaces(stops);
    const firstByRoot = new Map<string, StopDto>();
    const result = new Map<string, StopDto>();
    for (const stop of stops) {
      const root = groups.get(stop.id) ?? stop.id;
      const first = firstByRoot.get(root);
      if (first) result.set(stop.id, first);
      else firstByRoot.set(root, stop);
    }
    return result;
  }, [stops]);

  const spentAt = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of snapshot.expenses) if (e.stopId) map.set(e.stopId, (map.get(e.stopId) ?? 0) + e.amountMinor);
    return map;
  }, [snapshot.expenses]);

  const suggestion = useMemo(() => {
    const middle = stops.filter((s) => s.pinned === null);
    if (middle.length < 2 || !stops.every(hasCoords)) return null;
    const result = optimiseOrder(stops.filter(hasCoords).map((s) => ({ id: s.id, lat: s.lat, lng: s.lng })));
    if (result.km >= result.currentKm) return null;
    const names = new Map(stops.map((s) => [s.id, s.name]));
    return { ...result, middle: result.order.slice(1, -1), names: result.order.map((id) => names.get(id) ?? '') };
  }, [stops]);

  const totalKm = slots.reduce((sum, s) => sum + (s.km ?? 0), 0);
  const totalMinutes = slots.reduce((sum, s) => sum + (s.minutes ?? 0), 0);
  const unknown = slots.some((s) => s.km === null);

  const setLeg = useTripMutation(tripId, (input: { fromStopId: string; toStopId: string; mode: TravelMode }) => api.setLeg(tripId, input));
  const move = useTripMutation(tripId, (input: { stopId: string; afterStopId: string }) =>
    api.moveStop(tripId, input.stopId, { afterStopId: input.afterStopId, beforeStopId: null }),
  );
  const remove = useTripMutation(tripId, (stopId: string) => api.removeStop(tripId, stopId), { success: 'Stop removed' });
  const reorder = useTripMutation(tripId, (order: string[]) => api.reorderStops(tripId, order), { success: 'Route reordered' });

  const timeOf = (iso: string) => `${dayLabelOf(iso, trip)}, ${localTimeOf(iso, trip.timezone)}`;

  return (
    <>
      <TwoColumn
        sideFirst
        sticky
        side={
          <>
            <Card className="mt-1 flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand">
                <RouteIcon className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold">
                  {trip.originLabel} to {trip.destinationLabel}
                </p>
                <p className="text-[13px] text-muted">
                  {stops.length} stops{totalKm > 0 ? ` · about ${totalKm.toLocaleString('en-IN')} km` : ''}
                  {totalMinutes > 0 ? ` · ${formatDuration(totalMinutes)} on the move` : ''}
                  {unknown && totalKm > 0 ? ' so far' : ''}
                </p>
              </div>
            </Card>

            {suggestion && !isClosed ? (
              <Card className="mt-3 bg-brand-soft shadow-none">
                <div className="flex items-start gap-3">
                  <Sparkles className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-bold text-ink">
                      A shorter order saves about {(suggestion.currentKm - suggestion.km).toLocaleString('en-IN')} km
                    </p>
                    <p className="mt-0.5 text-[13px] text-ink-soft">{suggestion.names.join(' → ')}</p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      {suggestion.method === 'exact' ? 'Checked every possible order' : 'Best order found quickly'}, keeping the start and
                      end fixed.
                    </p>
                  </div>
                </div>
                <Button size="sm" className="mt-3" block onClick={() => reorder.mutate(suggestion.middle)} loading={reorder.isPending}>
                  Use this order
                </Button>
              </Card>
            ) : null}
          </>
        }
        main={
          <>
            <ol className="relative mt-5">
              {stops.map((stop, index) => {
                const slot = slots[index];
                const prev = stops[index - 1];
                const next = stops[index + 1];
                const canUp = stop.pinned === null && prev !== undefined && prev.pinned === null;
                const canDown = stop.pinned === null && next !== undefined && next.pinned === null;
                const spent = spentAt.get(stop.id) ?? 0;
                const twin = sameAs.get(stop.id);
                const warning = warnings.get(stop.id);
                return (
                  <li key={stop.id} className="relative">
                    <div className="flex gap-3">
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
                        {next ? <span className="w-0.5 flex-1 bg-line" aria-hidden /> : null}
                      </div>

                      <div className="min-w-0 flex-1 pb-2">
                        <Card className="px-4 py-3">
                          <div className="flex items-start gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-bold uppercase tracking-wide text-faint">
                                {stop.pinned === 'ORIGIN' ? 'Start' : stop.pinned === 'DESTINATION' ? 'End' : `Stop ${index}`}
                              </p>
                              <p className="truncate text-[16px] font-bold">{stop.name}</p>
                            </div>
                            {!isClosed ? (
                              <div className="-mr-2 flex items-center">
                                {canUp ? (
                                  <IconButton
                                    label={`Move ${stop.name} earlier`}
                                    onClick={() => move.mutate({ stopId: stop.id, afterStopId: stops[index - 2].id })}
                                  >
                                    <ChevronUp className="size-4" aria-hidden />
                                  </IconButton>
                                ) : null}
                                {canDown ? (
                                  <IconButton
                                    label={`Move ${stop.name} later`}
                                    onClick={() => move.mutate({ stopId: stop.id, afterStopId: next.id })}
                                  >
                                    <ChevronDown className="size-4" aria-hidden />
                                  </IconButton>
                                ) : null}
                                <IconButton
                                  label={`Edit ${stop.name}`}
                                  onClick={() => setTarget({ stop, afterStopId: null, beforeStopId: null })}
                                >
                                  <Pencil className="size-4" aria-hidden />
                                </IconButton>
                                {stop.pinned === null ? (
                                  <IconButton label={`Remove ${stop.name}`} onClick={() => setRemoving(stop)} danger>
                                    <Trash2 className="size-4" aria-hidden />
                                  </IconButton>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                          {stop.arriveAt || stop.departAt ? (
                            <p className="mt-1 text-[13px] text-muted">
                              {stop.arriveAt ? `Arrive ${timeOf(stop.arriveAt)}` : ''}
                              {stop.arriveAt && stop.departAt ? ' · ' : ''}
                              {stop.departAt ? `Leave ${timeOf(stop.departAt)}` : ''}
                            </p>
                          ) : null}
                          {stop.notes ? <p className="mt-1 text-[13px] text-ink-soft">{stop.notes}</p> : null}
                          {spent > 0 || twin || warning ? (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {spent > 0 ? <Pill>{formatMoney(spent, trip.currency)} spent here</Pill> : null}
                              {twin ? <Pill tone="brand">Same place as {twin.name}</Pill> : null}
                              {warning ? (
                                <Pill tone="warn">
                                  <AlertTriangle className="size-3.5" aria-hidden /> {warning}
                                </Pill>
                              ) : null}
                            </div>
                          ) : null}
                        </Card>

                        {slot ? (
                          <LegRow
                            slot={slot}
                            disabled={isClosed}
                            pending={
                              setLeg.isPending && setLeg.variables?.fromStopId === slot.from.id && setLeg.variables.toStopId === slot.to.id
                            }
                            onPick={(mode) => setLeg.mutate({ fromStopId: slot.from.id, toStopId: slot.to.id, mode })}
                            onAdd={() => setTarget({ stop: null, afterStopId: slot.from.id, beforeStopId: slot.to.id })}
                          />
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </>
        }
      />

      <StopSheet target={target} onClose={() => setTarget(null)} />

      <Sheet
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={removing ? `Remove ${removing.name}?` : 'Remove stop'}
        description="The legs on either side join up. Expenses tagged to this stop stay in the trip."
        footer={
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setRemoving(null)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => removing && remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
            >
              Remove
            </Button>
          </div>
        }
      >
        <p className="text-sm text-muted">Anyone in the trip can add it back later.</p>
      </Sheet>
    </>
  );
}

function IconButton({
  label,
  onClick,
  children,
  danger = false,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        'rounded-lg p-2 text-faint transition',
        danger ? 'hover:bg-owes-soft hover:text-owes' : 'hover:bg-paper hover:text-ink',
      )}
    >
      {children}
    </button>
  );
}

function LegRow({
  slot,
  disabled,
  pending,
  onPick,
  onAdd,
}: {
  slot: SlotView;
  disabled: boolean;
  pending: boolean;
  onPick: (mode: TravelMode) => void;
  onAdd: () => void;
}) {
  const Icon = MODE_ICONS[slot.mode];
  return (
    <div className={cn('my-2 rounded-2xl border border-dashed border-line px-3 py-2.5', pending && 'opacity-60')}>
      <div className="flex items-center gap-2">
        <span
          className="flex size-7 items-center justify-center rounded-full text-white"
          style={{ backgroundColor: MODE_INFO[slot.mode].color }}
        >
          <Icon className="size-3.5" aria-hidden />
        </span>
        <p className="min-w-0 flex-1 text-[13px] font-semibold text-ink-soft">
          {MODE_INFO[slot.mode].label}
          {slot.km !== null ? <span className="font-normal text-muted"> · {slot.km.toLocaleString('en-IN')} km</span> : null}
          {slot.minutes !== null ? <span className="font-normal text-muted"> · {formatDuration(slot.minutes)}</span> : null}
          {!slot.saved ? <span className="font-normal text-faint"> · suggested</span> : null}
        </p>
        {!disabled ? (
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[12px] font-semibold text-brand hover:bg-brand-soft"
          >
            <Plus className="size-3.5" aria-hidden /> Stop
          </button>
        ) : null}
      </div>
      {!disabled ? (
        <div
          className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto"
          role="radiogroup"
          aria-label={`How you travel from ${slot.from.name} to ${slot.to.name}`}
        >
          {TRAVEL_MODES.map((mode) => {
            const ModeIcon = MODE_ICONS[mode];
            const active = slot.saved && slot.mode === mode;
            return (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={MODE_INFO[mode].label}
                title={MODE_INFO[mode].label}
                onClick={() => onPick(mode)}
                className={cn(
                  'flex h-8 min-w-10 items-center justify-center rounded-full border px-2.5 transition',
                  active ? 'border-transparent text-white' : 'border-line bg-white text-muted hover:text-ink',
                )}
                style={active ? { backgroundColor: MODE_INFO[mode].color } : undefined}
              >
                <ModeIcon className="size-4" aria-hidden />
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
