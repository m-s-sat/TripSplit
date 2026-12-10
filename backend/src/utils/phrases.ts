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

export function tripDatesPhrase(startDate: string, endDate: string): string {
  const startYear = startDate.slice(0, 4);
  const endYear = endDate.slice(0, 4);
  if (startDate === endDate) return `${formatDateShort(startDate)} ${startYear}`;
  if (startYear === endYear) return `${formatDateShort(startDate)} to ${formatDateShort(endDate)} ${endYear}`;
  return `${formatDateShort(startDate)} ${startYear} to ${formatDateShort(endDate)} ${endYear}`;
}
