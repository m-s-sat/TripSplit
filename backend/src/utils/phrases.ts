import { dayNumberOf, formatDateShort, localDateOf, localTimeOf, tripDayCount } from '@tripsplit/shared';
import type { TripRow } from '../db/schema';

type TripDates = Pick<TripRow, 'startDate' | 'endDate' | 'timezone'>;

export function dayPhrase(instant: string, trip: TripDates): string {
  const day = dayNumberOf(instant, trip.startDate, trip.timezone);
  if (day >= 1 && day <= tripDayCount(trip.startDate, trip.endDate)) return `Day ${day}`;
  return formatDateShort(localDateOf(instant, trip.timezone));
}

export function leavingPhrase(until: Date, trip: TripDates): string {
  const instant = until.toISOString();
  if (localTimeOf(instant, trip.timezone) === '00:00') {
    return `after ${dayPhrase(new Date(until.getTime() - 1).toISOString(), trip)}`;
  }
  return `on ${dayPhrase(instant, trip)}`;
}
