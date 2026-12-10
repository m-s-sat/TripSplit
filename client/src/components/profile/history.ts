import { TRIP_RETENTION_DAYS, formatMoney, type Role, type TripDeleteResultDto, type TripHistoryDto } from '@tripsplit/shared';
import { exitDoneMessage } from '@/lib/exit';

export type BalanceTone = 'neutral' | 'gets' | 'owes';

export interface BalanceWords {
  tone: BalanceTone;
  text: string;
}

export interface HistoryGroups {
  current: TripHistoryDto[];
  past: TripHistoryDto[];
}

export interface DeleteCopy {
  action: string;
  title: string;
  description: string;
  confirm: string;
}

export const RETENTION_NOTE = `Trips are deleted automatically ${TRIP_RETENTION_DAYS} days after their end date, for everyone on them.`;

const ISO_DATE_LENGTH = 10;

const longDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const dayMonth = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

function utcDate(date: string): Date {
  const [year, month, day] = calendarDate(date).split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function calendarDate(value: string): string {
  return value.slice(0, ISO_DATE_LENGTH);
}

export function formatLongDate(date: string): string {
  return longDate.format(utcDate(date));
}

export function formatDateRange(startDate: string, endDate: string): string {
  if (calendarDate(startDate) === calendarDate(endDate)) return formatLongDate(endDate);
  const sameYear = startDate.slice(0, 4) === endDate.slice(0, 4);
  const start = sameYear ? dayMonth.format(utcDate(startDate)) : formatLongDate(startDate);
  return `${start} to ${formatLongDate(endDate)}`;
}

export function balanceWords(net: number, currency: string): BalanceWords {
  if (net === 0) return { tone: 'neutral', text: 'You are settled' };
  if (net > 0) return { tone: 'gets', text: `You get back ${formatMoney(net, currency)}` };
  return { tone: 'owes', text: `You owe ${formatMoney(-net, currency)}` };
}

export function roleLabel(role: Role): string {
  return role === 'ADMIN' ? 'Admin' : 'Member';
}

export function isPastTrip(trip: Pick<TripHistoryDto, 'endDate'>, today: string): boolean {
  return calendarDate(trip.endDate) < today;
}

export function groupHistory(trips: readonly TripHistoryDto[], today: string): HistoryGroups {
  const current = trips
    .filter((trip) => !isPastTrip(trip, today))
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name));
  const past = trips
    .filter((trip) => isPastTrip(trip, today))
    .sort((a, b) => b.endDate.localeCompare(a.endDate) || a.name.localeCompare(b.name));
  return { current, past };
}

export function deleteCopy(trip: Pick<TripHistoryDto, 'deleteMode' | 'name' | 'memberCount'>): DeleteCopy {
  if (trip.deleteMode === 'DELETE') {
    const solo = trip.memberCount === 1;
    const everyone = solo ? 'you' : `all ${trip.memberCount} people on it`;
    return {
      action: 'Delete trip',
      title: solo ? 'Delete this trip?' : 'Delete this trip for everyone?',
      description: `${trip.name} is removed for ${everyone}, with its route, expenses and payments. This cannot be undone.`,
      confirm: 'Delete trip',
    };
  }
  return {
    action: 'Exit trip',
    title: 'Exit this trip?',
    description: `You leave ${trip.name} and lose access to it. Everyone else keeps the trip, its expenses and balances.`,
    confirm: 'Exit trip',
  };
}

export function historyAnnouncement(status: 'pending' | 'error' | 'success', count: number): string {
  if (status === 'pending') return 'Loading your trips';
  if (status === 'error') return 'Could not load your trips';
  return `${count} ${count === 1 ? 'trip' : 'trips'} in your history`;
}

export function deleteDoneMessage(result: Pick<TripDeleteResultDto, 'mode'>, name: string): string {
  return result.mode === 'DELETED' ? `${name} deleted for everyone` : exitDoneMessage(name);
}
