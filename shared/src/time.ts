const DAY_MS = 86_400_000;

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

function localParts(instantMs: number, timeZone: string) {
  const parts = partsFormatter(timeZone).formatToParts(new Date(instantMs));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: get('hour') % 24,
    minute: get('minute'),
    second: get('second'),
  };
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    partsFormatter(timeZone);
    return true;
  } catch {
    return false;
  }
}

export function tzOffsetMs(instantMs: number, timeZone: string): number {
  const p = localParts(instantMs, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instantMs / 1000) * 1000;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

export function localDateOf(iso: string | number, timeZone: string): string {
  const ms = typeof iso === 'number' ? iso : Date.parse(iso);
  const p = localParts(ms, timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function localTimeOf(iso: string, timeZone: string): string {
  const p = localParts(Date.parse(iso), timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

function dateParts(date: string): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number);
  return [y, m, d];
}

export function zonedTimeToIso(date: string, time: string, timeZone: string): string {
  const [y, m, d] = dateParts(date);
  const [hh, mm] = time.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, hh || 0, mm || 0);
  let instant = guess - tzOffsetMs(guess, timeZone);
  const corrected = guess - tzOffsetMs(instant, timeZone);
  if (corrected !== instant) instant = corrected;
  return new Date(instant).toISOString();
}

export function startOfLocalDay(date: string, timeZone: string): string {
  return zonedTimeToIso(date, '00:00', timeZone);
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = dateParts(date);
  const next = new Date(Date.UTC(y, m - 1, d) + days * DAY_MS);
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

export function diffDays(later: string, earlier: string): number {
  const [y1, m1, d1] = dateParts(later);
  const [y2, m2, d2] = dateParts(earlier);
  return Math.round((Date.UTC(y1, m1 - 1, d1) - Date.UTC(y2, m2 - 1, d2)) / DAY_MS);
}

export function tripDayCount(startDate: string, endDate: string): number {
  return diffDays(endDate, startDate) + 1;
}

export function dayNumberOf(iso: string, startDate: string, timeZone: string): number {
  return diffDays(localDateOf(iso, timeZone), startDate) + 1;
}

export function dateOfDay(startDate: string, day: number): string {
  return addDays(startDate, day - 1);
}

export function formatDateShort(date: string): string {
  const [y, m, d] = dateParts(date);
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(y, m - 1, d)),
  );
}

export interface TripWindow {
  from: number;
  until: number;
}

export function tripWindow(startDate: string, endDate: string, timeZone: string): TripWindow {
  return {
    from: Date.parse(startOfLocalDay(startDate, timeZone)),
    until: Date.parse(startOfLocalDay(addDays(endDate, 1), timeZone)) - 1,
  };
}

export function clampToWindow(instant: number, window?: TripWindow): number {
  if (!window) return instant;
  return Math.min(Math.max(instant, window.from), window.until);
}
