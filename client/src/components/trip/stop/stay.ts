import { formatDuration, type StopDto } from '@tripsplit/shared';

export const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const MINUTES_PER_DAY = HOURS_PER_DAY * MINUTES_PER_HOUR;
const MS_PER_MINUTE = 60_000;

type StayTiming = Pick<StopDto, 'stayMinutes' | 'arriveAt' | 'departAt'>;

export function stayMinutesOf({ stayMinutes, arriveAt, departAt }: StayTiming): number | null {
  if (stayMinutes !== null) return stayMinutes;
  if (!arriveAt || !departAt) return null;
  const gap = Math.round((Date.parse(departAt) - Date.parse(arriveAt)) / MS_PER_MINUTE);
  return gap > 0 ? gap : null;
}

export function formatStay(minutes: number): string {
  const days = Math.floor(minutes / MINUTES_PER_DAY);
  const rest = minutes % MINUTES_PER_DAY;
  if (days === 0) return formatDuration(rest);
  const label = `${days} ${days === 1 ? 'day' : 'days'}`;
  return rest === 0 ? label : `${label} ${formatDuration(rest)}`;
}

export function isStayEmpty(hours: string, minutes: string): boolean {
  return hours.trim() === '' && minutes.trim() === '';
}

export function stayFromDraft(hours: string, minutes: string): number | null {
  if (isStayEmpty(hours, minutes)) return null;
  return Number(hours || 0) * MINUTES_PER_HOUR + Number(minutes || 0);
}
