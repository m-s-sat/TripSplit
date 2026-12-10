import { describe, expect, it } from 'vitest';
import { startOfLocalDay, zonedTimeToIso } from '@tripsplit/shared';
import { defaultActiveFrom, joinDateFor } from '@/components/trip/invite/joinDay';
import { END, START, TZ, tripDates } from './fixtures';

function instant(date: string, time: string, timeZone = TZ): number {
  return Date.parse(zonedTimeToIso(date, time, timeZone));
}

describe('joinDateFor', () => {
  it('uses today when today falls inside the trip', () => {
    expect(joinDateFor(tripDates, START)).toBe(START);
    expect(joinDateFor(tripDates, '2026-12-14')).toBe('2026-12-14');
    expect(joinDateFor(tripDates, END)).toBe(END);
  });

  it('falls back to the first day before or after the trip', () => {
    expect(joinDateFor(tripDates, '2026-12-01')).toBe(START);
    expect(joinDateFor(tripDates, '2027-01-03')).toBe(START);
  });
});

describe('defaultActiveFrom', () => {
  it('starts at midnight today in the trip time zone during the trip', () => {
    expect(defaultActiveFrom(tripDates, instant('2026-12-14', '18:30'))).toBe(startOfLocalDay('2026-12-14', TZ));
  });

  it('uses the trip calendar, not UTC, to decide what today is', () => {
    const lateNightInIndia = instant('2026-12-15', '01:00');
    expect(new Date(lateNightInIndia).toISOString().slice(0, 10)).toBe('2026-12-14');
    expect(defaultActiveFrom(tripDates, lateNightInIndia)).toBe(startOfLocalDay('2026-12-15', TZ));
  });

  it('uses the first day of the trip when today is outside it', () => {
    expect(defaultActiveFrom(tripDates, instant('2026-12-10', '09:00'))).toBe(startOfLocalDay(START, TZ));
    expect(defaultActiveFrom(tripDates, instant('2026-12-20', '09:00'))).toBe(startOfLocalDay(START, TZ));
  });

  it('works for trips in other time zones', () => {
    const london = { ...tripDates, timezone: 'Europe/London' };
    expect(defaultActiveFrom(london, instant('2026-12-13', '23:30', 'Europe/London'))).toBe(startOfLocalDay('2026-12-13', 'Europe/London'));
  });
});
