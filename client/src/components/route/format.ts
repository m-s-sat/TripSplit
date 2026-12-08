import { localTimeOf, type StopDto, type TripDto } from '@tripsplit/shared';
import { formatStay, stayMinutesOf } from '@/components/trip/stop/stay';
import { dayLabelOf } from '@/lib/trip';

const NUMBER_LOCALE = 'en-IN';
const PART_SEPARATOR = ' · ';

type TripClock = Pick<TripDto, 'startDate' | 'endDate' | 'timezone'>;

export function formatKm(km: number): string {
  return `${km.toLocaleString(NUMBER_LOCALE)} km`;
}

export function stopLabelOf(stop: StopDto, index: number): string {
  if (stop.pinned === 'ORIGIN') return 'Start';
  if (stop.pinned === 'DESTINATION') return 'End';
  return `Stop ${index}`;
}

function timeOf(iso: string, trip: TripClock): string {
  return `${dayLabelOf(iso, trip)}, ${localTimeOf(iso, trip.timezone)}`;
}

export function stopTimingOf(stop: StopDto, trip: TripClock): string {
  const stay = stayMinutesOf(stop);
  return [
    stop.arriveAt ? `Arrive ${timeOf(stop.arriveAt, trip)}` : null,
    stop.departAt ? `Leave ${timeOf(stop.departAt, trip)}` : null,
    stay ? `Stay ${formatStay(stay)}` : null,
  ]
    .filter((part) => part !== null)
    .join(PART_SEPARATOR);
}
