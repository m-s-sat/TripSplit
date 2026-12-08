import {
  addDays,
  buildReport,
  dateOfDay,
  dayNumberOf,
  formatDateShort,
  localDateOf,
  startOfLocalDay,
  tripDayCount,
  tripWindow,
  type MemberDto,
  type ReportInput,
  type TripDto,
  type TripReport,
  type TripSnapshot,
} from '@tripsplit/shared';

export interface TripDay {
  day: number;
  date: string;
  label: string;
  short: string;
  isToday: boolean;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function todayIn(timeZone: string): string {
  return localDateOf(Date.now(), timeZone);
}

export function tripDays(trip: Pick<TripDto, 'startDate' | 'endDate' | 'timezone'>): TripDay[] {
  const today = todayIn(trip.timezone);
  return Array.from({ length: tripDayCount(trip.startDate, trip.endDate) }, (_, i) => {
    const date = dateOfDay(trip.startDate, i + 1);
    return { day: i + 1, date, label: `Day ${i + 1}`, short: formatDateShort(date), isToday: date === today };
  });
}

export function dayLabelOf(instant: string, trip: Pick<TripDto, 'startDate' | 'endDate' | 'timezone'>): string {
  const day = dayNumberOf(instant, trip.startDate, trip.timezone);
  if (day < 1) return 'Before the trip';
  if (day > tripDayCount(trip.startDate, trip.endDate)) return 'After the trip';
  return `Day ${day}`;
}

export function dayStartIso(date: string, timeZone: string): string {
  return startOfLocalDay(date, timeZone);
}

export function dayAfterIso(date: string, timeZone: string): string {
  return startOfLocalDay(addDays(date, 1), timeZone);
}

export function periodLabel(member: MemberDto, trip: Pick<TripDto, 'startDate' | 'endDate' | 'timezone'>): string {
  const total = tripDayCount(trip.startDate, trip.endDate);
  const parts = member.periods.map((period) => {
    const from = Math.max(1, dayNumberOf(period.activeFrom, trip.startDate, trip.timezone));
    const until = period.activeUntil
      ? Math.min(total, dayNumberOf(new Date(Date.parse(period.activeUntil) - 1).toISOString(), trip.startDate, trip.timezone))
      : total;
    if (from <= 1 && until >= total) return 'Whole trip';
    if (until >= total) return `From Day ${from}`;
    if (from <= 1) return `Until Day ${until}`;
    return from === until ? `Day ${from} only` : `Day ${from} to ${until}`;
  });
  return parts.join(', ');
}

export function isActiveAt(member: MemberDto, instant: number): boolean {
  return member.periods.some((p) => Date.parse(p.activeFrom) <= instant && (p.activeUntil === null || instant < Date.parse(p.activeUntil)));
}

export function hasLeft(member: MemberDto): boolean {
  const latest = member.periods[member.periods.length - 1];
  return Boolean(latest?.activeUntil);
}

const UPI_NOTE_LIMIT = 60;

export function upiLink(payee: MemberDto, amountMinor: number, note: string): string | null {
  if (!payee.upiId) return null;
  const params: Array<[string, string]> = [
    ['pa', payee.upiId],
    ['pn', payee.displayName],
    ['am', (amountMinor / 100).toFixed(2)],
    ['cu', 'INR'],
    ['tn', Array.from(note).slice(0, UPI_NOTE_LIMIT).join('')],
  ];
  return `upi://pay?${params.map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join('&')}`;
}

export function reportInputOf(snapshot: TripSnapshot): ReportInput {
  const { trip } = snapshot;
  return {
    memberIds: snapshot.members.map((m) => m.id),
    periods: snapshot.members.flatMap((m) =>
      m.periods.map((p) => ({ memberId: m.id, activeFrom: p.activeFrom, activeUntil: p.activeUntil })),
    ),
    expenses: snapshot.expenses,
    transfers: snapshot.transfers,
    startDate: trip.startDate,
    endDate: trip.endDate,
    timezone: trip.timezone,
    window: tripWindow(trip.startDate, trip.endDate, trip.timezone),
  };
}

export function reportOf(snapshot: TripSnapshot): TripReport {
  return buildReport(reportInputOf(snapshot));
}

export function memberMap(snapshot: TripSnapshot): Map<string, MemberDto> {
  return new Map(snapshot.members.map((m) => [m.id, m]));
}

export function nameOf(members: Map<string, MemberDto>, id: string | null, meId?: string): string {
  if (!id) return 'Someone';
  if (meId && id === meId) return 'You';
  return members.get(id)?.displayName ?? 'Someone';
}
