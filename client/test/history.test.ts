import { describe, expect, it } from 'vitest';
import { TRIP_RETENTION_DAYS, formatMoney, retentionDate, type TripHistoryDto } from '@tripsplit/shared';
import {
  RETENTION_NOTE,
  balanceWords,
  calendarDate,
  deleteCopy,
  deleteDoneMessage,
  formatDateRange,
  formatLongDate,
  groupHistory,
  historyAnnouncement,
  isPastTrip,
  roleLabel,
} from '@/components/profile/history';

const TODAY = '2026-12-10';

function history(id: string, startDate: string, endDate: string, overrides: Partial<TripHistoryDto> = {}): TripHistoryDto {
  return {
    id,
    name: `Trip ${id}`,
    originLabel: 'Mumbai',
    destinationLabel: 'Goa',
    startDate,
    endDate,
    currency: 'INR',
    status: 'OPEN',
    memberCount: 4,
    totalMinor: 1_200_000,
    myNet: 0,
    isDemo: false,
    role: 'MEMBER',
    joinedAt: `${startDate}T00:00:00.000Z`,
    settled: true,
    deleteMode: 'EXIT',
    canDelete: true,
    deleteBlockedReason: null,
    deletesOn: retentionDate(endDate),
    ...overrides,
  };
}

describe('balanceWords', () => {
  it('describes a zero balance as settled', () => {
    expect(balanceWords(0, 'INR')).toEqual({ tone: 'neutral', text: 'You are settled' });
  });

  it('describes money owed to the viewer', () => {
    expect(balanceWords(150_000, 'INR')).toEqual({ tone: 'gets', text: `You get back ${formatMoney(150_000, 'INR')}` });
    expect(balanceWords(150_000, 'INR').text).toContain('1,500');
  });

  it('describes money the viewer owes without a minus sign', () => {
    const words = balanceWords(-45_050, 'INR');
    expect(words).toEqual({ tone: 'owes', text: `You owe ${formatMoney(45_050, 'INR')}` });
    expect(words.text).toContain('450.50');
    expect(words.text).not.toContain(String.fromCodePoint(0x2212));
  });

  it('respects currencies without minor units', () => {
    expect(balanceWords(-1200, 'JPY').text).toBe(`You owe ${formatMoney(1200, 'JPY')}`);
  });
});

describe('groupHistory', () => {
  const ongoing = history('ongoing', '2026-12-08', '2026-12-12');
  const endsToday = history('today', '2026-12-05', TODAY);
  const upcomingLate = history('late', '2027-02-01', '2027-02-04');
  const upcomingSoon = history('soon', '2026-12-20', '2026-12-24');
  const recent = history('recent', '2026-11-20', '2026-11-25');
  const old = history('old', '2026-09-01', '2026-09-03');
  const trips = [old, upcomingLate, recent, ongoing, endsToday, upcomingSoon];

  it('splits trips that have not ended from past trips', () => {
    const groups = groupHistory(trips, TODAY);
    expect(groups.current.map((t) => t.id)).toEqual(['today', 'ongoing', 'soon', 'late']);
    expect(groups.past.map((t) => t.id)).toEqual(['recent', 'old']);
  });

  it('treats a trip ending today as current', () => {
    expect(isPastTrip(endsToday, TODAY)).toBe(false);
    expect(isPastTrip(recent, TODAY)).toBe(true);
  });

  it('breaks ties by name and does not mutate the input', () => {
    const a = history('a', '2026-12-20', '2026-12-22', { name: 'Alpha' });
    const b = history('b', '2026-12-20', '2026-12-22', { name: 'Beta' });
    const input = [b, a];
    expect(groupHistory(input, TODAY).current.map((t) => t.name)).toEqual(['Alpha', 'Beta']);
    expect(input.map((t) => t.name)).toEqual(['Beta', 'Alpha']);
  });

  it('handles an empty history', () => {
    expect(groupHistory([], TODAY)).toEqual({ current: [], past: [] });
  });
});

describe('dates', () => {
  it('reads calendar dates from plain dates and timestamps', () => {
    expect(calendarDate('2027-03-10')).toBe('2027-03-10');
    expect(calendarDate('2027-03-10T00:00:00.000Z')).toBe('2027-03-10');
  });

  it('formats dates with the year', () => {
    expect(formatLongDate('2027-03-10')).toBe('10 Mar 2027');
    expect(formatLongDate('2027-03-10T00:00:00.000Z')).toBe('10 Mar 2027');
  });

  it('shortens ranges inside one year and keeps both years across a new year', () => {
    expect(formatDateRange('2026-12-12', '2026-12-17')).toBe('12 Dec to 17 Dec 2026');
    expect(formatDateRange('2026-12-30', '2027-01-02')).toBe('30 Dec 2026 to 2 Jan 2027');
    expect(formatDateRange('2026-12-12', '2026-12-12')).toBe('12 Dec 2026');
  });

  it('matches the shared retention rule for the auto delete date', () => {
    expect(TRIP_RETENTION_DAYS).toBe(90);
    expect(formatLongDate(retentionDate('2026-12-10'))).toBe('10 Mar 2027');
    expect(RETENTION_NOTE).toContain('90 days');
  });
});

describe('delete copy', () => {
  it('explains that deleting removes the trip for everyone', () => {
    const copy = deleteCopy(history('x', '2026-09-01', '2026-09-03', { deleteMode: 'DELETE', name: 'Goa', memberCount: 5 }));
    expect(copy.action).toBe('Delete trip');
    expect(copy.title).toContain('everyone');
    expect(copy.description).toContain('all 5 people');
    expect(copy.description).toContain('cannot be undone');
  });

  it('speaks to a solo admin directly', () => {
    const copy = deleteCopy(history('x', '2026-09-01', '2026-09-03', { deleteMode: 'DELETE', memberCount: 1 }));
    expect(copy.description).toContain('for you,');
    expect(copy.title).toBe('Delete this trip?');
  });

  it('explains that exiting only takes the viewer off the trip', () => {
    const copy = deleteCopy(history('x', '2026-09-01', '2026-09-03', { deleteMode: 'EXIT', name: 'Goa' }));
    expect(copy.action).toBe('Exit trip');
    expect(copy.title).toBe('Exit this trip?');
    expect(copy.confirm).toBe('Exit trip');
    expect(copy.description).toContain('You leave Goa and lose access to it');
    expect(copy.description).toContain('Everyone else keeps the trip');
  });

  it('confirms what happened', () => {
    expect(deleteDoneMessage({ mode: 'DELETED' }, 'Goa')).toBe('Goa deleted for everyone');
    expect(deleteDoneMessage({ mode: 'EXITED' }, 'Goa')).toBe('You exited Goa');
  });

  it('labels roles', () => {
    expect(roleLabel('ADMIN')).toBe('Admin');
    expect(roleLabel('MEMBER')).toBe('Member');
  });
});

describe('historyAnnouncement', () => {
  it('announces loading, errors and counts', () => {
    expect(historyAnnouncement('pending', 0)).toBe('Loading your trips');
    expect(historyAnnouncement('error', 0)).toBe('Could not load your trips');
    expect(historyAnnouncement('success', 1)).toBe('1 trip in your history');
    expect(historyAnnouncement('success', 3)).toBe('3 trips in your history');
  });
});
