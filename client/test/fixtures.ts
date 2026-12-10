import { dateOfDay, startOfLocalDay, type ExpenseDto, type MemberDto, type TripDto, type TripSnapshot } from '@tripsplit/shared';

export const TZ = 'Asia/Kolkata';
export const START = '2026-12-12';
export const END = '2026-12-17';

export const tripDates = { startDate: START, endDate: END, timezone: TZ };

export const dayStart = (day: number): string => startOfLocalDay(dateOfDay(START, day), TZ);

export const atNoon = (day: number): string => new Date(Date.parse(dayStart(day)) + 12 * 3600 * 1000).toISOString();

export type PeriodSpec = [string, string | null];

export function member(id: string, periods: PeriodSpec[] = [[dayStart(1), null]], overrides: Partial<MemberDto> = {}): MemberDto {
  return {
    id,
    userId: `user-${id}`,
    displayName: id.charAt(0).toUpperCase() + id.slice(1),
    role: 'MEMBER',
    color: '#4338CA',
    joinedAt: periods[0]?.[0] ?? dayStart(1),
    upiId: null,
    periods: periods.map(([activeFrom, activeUntil], index) => ({ id: `${id}-p${index + 1}`, activeFrom, activeUntil })),
    exitedAt: null,
    version: 1,
    ...overrides,
  };
}

export function trip(overrides: Partial<TripDto> = {}): TripDto {
  return {
    id: 'trip-1',
    name: 'Goa Getaway',
    originLabel: 'Mumbai',
    destinationLabel: 'Goa',
    startDate: START,
    endDate: END,
    currency: 'INR',
    timezone: TZ,
    joinCode: 'GOA123',
    status: 'OPEN',
    closedAt: null,
    createdAt: dayStart(1),
    version: 1,
    isDemo: false,
    ...overrides,
  };
}

export function expense(partial: Partial<ExpenseDto> & { id: string; amountMinor: number; paidByMemberId: string }): ExpenseDto {
  return {
    occurredAt: atNoon(1),
    splitType: 'EQUAL',
    scope: 'ALL',
    isFixed: false,
    participants: [],
    title: 'Dinner',
    category: 'FOOD',
    stopId: null,
    notes: '',
    createdByMemberId: partial.paidByMemberId,
    createdAt: dayStart(1),
    version: 1,
    shares: {},
    needsReview: false,
    reviewReason: null,
    ...partial,
  };
}

export function snapshot(members: MemberDto[], expenses: ExpenseDto[] = []): TripSnapshot {
  return {
    trip: trip(),
    me: { memberId: members[0]?.id ?? 'none', role: 'ADMIN' },
    members,
    stops: [],
    legs: [],
    expenses,
    transfers: [],
    activity: [],
    invitations: [],
    ledger: {},
    plan: [],
    settled: false,
    totalMinor: 0,
  };
}
