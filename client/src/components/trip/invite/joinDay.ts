import { localDateOf, type TripDto } from '@tripsplit/shared';
import { dayStartIso } from '@/lib/trip';

type TripDates = Pick<TripDto, 'startDate' | 'endDate' | 'timezone'>;

export function joinDateFor(trip: Pick<TripDto, 'startDate' | 'endDate'>, today: string): string {
  return today >= trip.startDate && today <= trip.endDate ? today : trip.startDate;
}

export function defaultActiveFrom(trip: TripDates, now: number): string {
  return dayStartIso(joinDateFor(trip, localDateOf(now, trip.timezone)), trip.timezone);
}
