import { afterEach, describe, expect, it, vi } from 'vitest';
import { tripWindow } from '@tripsplit/shared';
import {
  dayAfterIso,
  dayLabelOf,
  dayStartIso,
  hasLeft,
  initials,
  isActiveAt,
  memberMap,
  nameOf,
  periodLabel,
  reportInputOf,
  reportOf,
  todayIn,
  tripDays,
  upiLink,
} from '@/lib/trip';
import { END, START, TZ, atNoon, dayStart, expense, member, snapshot, tripDates } from './fixtures';

function linkOf(amountMinor: number, note = 'TripSplit Goa', upiId: string | null = 'riya@okaxis'): string {
  const link = upiLink(member('riya', undefined, { displayName: 'Riya Sharma', upiId }), amountMinor, note);
  if (link === null) throw new Error('expected a UPI link');
  return link;
}

function paramsOf(link: string): URLSearchParams {
  return new URL(link).searchParams;
}

afterEach(() => {
  vi.useRealTimers();
});

describe('initials', () => {
  it('uses the first and last word of a multi word name', () => {
    expect(initials('Aman Kumar Singh')).toBe('AS');
    expect(initials('riya sharma')).toBe('RS');
  });

  it('uses the first two letters of a single word name', () => {
    expect(initials('neha')).toBe('NE');
    expect(initials('K')).toBe('K');
  });

  it('ignores surrounding and repeated whitespace', () => {
    expect(initials('   karan    mehta  ')).toBe('KM');
  });

  it('falls back to a question mark for blank names', () => {
    expect(initials('')).toBe('?');
    expect(initials('   ')).toBe('?');
  });
});

describe('upiLink', () => {
  it('returns null when the payee has no UPI ID', () => {
    expect(upiLink(member('riya'), 1000, 'note')).toBeNull();
    expect(upiLink(member('riya', undefined, { upiId: '' }), 1000, 'note')).toBeNull();
  });

  it('builds a upi://pay link with the parameters in the expected order', () => {
    const link = linkOf(123456);
    expect(link.startsWith('upi://pay?')).toBe(true);
    expect([...paramsOf(link).keys()]).toEqual(['pa', 'pn', 'am', 'cu', 'tn']);
  });

  it('round trips payee, amount, currency and note through the query string', () => {
    const params = paramsOf(linkOf(123456, 'TripSplit Goa & Gokarna'));
    expect(params.get('pa')).toBe('riya@okaxis');
    expect(params.get('pn')).toBe('Riya Sharma');
    expect(params.get('am')).toBe('1234.56');
    expect(params.get('cu')).toBe('INR');
    expect(params.get('tn')).toBe('TripSplit Goa & Gokarna');
  });

  it('percent encodes reserved characters so they cannot break the query', () => {
    const link = linkOf(5000, 'Rent=50% & tips?');
    expect(link).toContain('pa=riya%40okaxis');
    expect(link).toContain('tn=Rent%3D50%25%20%26%20tips%3F');
    expect(link.split('&')).toHaveLength(5);
  });

  it('formats minor units as rupees with exactly two decimals', () => {
    expect(paramsOf(linkOf(0)).get('am')).toBe('0.00');
    expect(paramsOf(linkOf(5)).get('am')).toBe('0.05');
    expect(paramsOf(linkOf(50)).get('am')).toBe('0.50');
    expect(paramsOf(linkOf(100)).get('am')).toBe('1.00');
    expect(paramsOf(linkOf(99999)).get('am')).toBe('999.99');
    expect(paramsOf(linkOf(12345678)).get('am')).toBe('123456.78');
  });

  it('encodes spaces as %20 because some UPI apps show a literal plus sign', () => {
    const link = linkOf(100, 'Goa trip');
    expect(link).toContain('pn=Riya%20Sharma');
    expect(link).toContain('tn=Goa%20trip');
    expect(link).not.toContain('+');
  });

  it('never splits an emoji when truncating the note', () => {
    const note = `${'x'.repeat(59)}🏖️ beach`;
    const tn = paramsOf(linkOf(100, note)).get('tn') ?? '';
    expect(tn).toBe(`${'x'.repeat(59)}🏖`);
    expect(tn).not.toContain('�');
  });

  it('truncates the transaction note to 60 characters', () => {
    const note = 'x'.repeat(80);
    expect(paramsOf(linkOf(100, note)).get('tn')).toBe('x'.repeat(60));
    expect(paramsOf(linkOf(100, 'short')).get('tn')).toBe('short');
  });
});

describe('todayIn and tripDays', () => {
  it('reports today in the trip time zone rather than UTC', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-14T19:00:00Z'));
    expect(todayIn('UTC')).toBe('2026-12-14');
    expect(todayIn(TZ)).toBe('2026-12-15');
  });

  it('lists one entry per trip day with labels and dates', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'));
    const days = tripDays(tripDates);
    expect(days).toHaveLength(6);
    expect(days.map((d) => d.day)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(days[0]).toEqual({ day: 1, date: START, label: 'Day 1', short: '12 Dec', isToday: false });
    expect(days[5].date).toBe(END);
    expect(days.some((d) => d.isToday)).toBe(false);
  });

  it('flags the local trip day as today', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-14T19:00:00Z'));
    const days = tripDays(tripDates);
    expect(days.filter((d) => d.isToday).map((d) => d.day)).toEqual([4]);
  });

  it('handles a single day trip', () => {
    expect(tripDays({ startDate: START, endDate: START, timezone: TZ })).toHaveLength(1);
  });
});

describe('dayLabelOf', () => {
  it('labels instants inside the trip by local day number', () => {
    expect(dayLabelOf(dayStart(1), tripDates)).toBe('Day 1');
    expect(dayLabelOf(atNoon(3), tripDates)).toBe('Day 3');
    expect(dayLabelOf(new Date(Date.parse(dayStart(7)) - 1).toISOString(), tripDates)).toBe('Day 6');
  });

  it('labels instants outside the trip window', () => {
    expect(dayLabelOf(new Date(Date.parse(dayStart(1)) - 1).toISOString(), tripDates)).toBe('Before the trip');
    expect(dayLabelOf(dayStart(7), tripDates)).toBe('After the trip');
  });
});

describe('dayStartIso and dayAfterIso', () => {
  it('returns local midnight as a UTC instant', () => {
    expect(Date.parse(dayStartIso(START, TZ))).toBe(Date.parse('2026-12-11T18:30:00Z'));
    expect(Date.parse(dayAfterIso(END, TZ))).toBe(Date.parse('2026-12-17T18:30:00Z'));
  });

  it('rolls over month and year boundaries', () => {
    expect(Date.parse(dayAfterIso('2026-12-31', 'UTC'))).toBe(Date.parse('2027-01-01T00:00:00Z'));
    expect(Date.parse(dayAfterIso('2028-02-28', 'UTC'))).toBe(Date.parse('2028-02-29T00:00:00Z'));
  });

  it('respects daylight saving transitions', () => {
    const start = Date.parse(dayStartIso('2026-03-08', 'America/New_York'));
    const end = Date.parse(dayAfterIso('2026-03-08', 'America/New_York'));
    expect(start).toBe(Date.parse('2026-03-08T05:00:00Z'));
    expect(end - start).toBe(23 * 3600 * 1000);
  });
});

describe('periodLabel', () => {
  it('describes a member present for the whole trip', () => {
    expect(periodLabel(member('a'), tripDates)).toBe('Whole trip');
    expect(periodLabel(member('a', [['2026-12-01T00:00:00Z', null]]), tripDates)).toBe('Whole trip');
    expect(periodLabel(member('a', [[dayStart(1), dayStart(7)]]), tripDates)).toBe('Whole trip');
  });

  it('describes late joiners and early leavers', () => {
    expect(periodLabel(member('a', [[dayStart(3), null]]), tripDates)).toBe('From Day 3');
    expect(periodLabel(member('a', [[dayStart(1), dayStart(4)]]), tripDates)).toBe('Until Day 3');
    expect(periodLabel(member('a', [[atNoon(1), atNoon(4)]]), tripDates)).toBe('Until Day 4');
  });

  it('describes a bounded stay in the middle of the trip', () => {
    expect(periodLabel(member('a', [[dayStart(2), dayStart(5)]]), tripDates)).toBe('Day 2 to 4');
    expect(periodLabel(member('a', [[dayStart(2), dayStart(3)]]), tripDates)).toBe('Day 2 only');
  });

  it('joins several periods in order', () => {
    const periods: Array<[string, string | null]> = [
      [dayStart(1), dayStart(3)],
      [dayStart(5), null],
    ];
    expect(periodLabel(member('a', periods), tripDates)).toBe('Until Day 2, From Day 5');
  });
});

describe('isActiveAt and hasLeft', () => {
  const leaver = member('a', [[dayStart(2), dayStart(4)]]);

  it('treats the start as inclusive and the end as exclusive', () => {
    expect(isActiveAt(leaver, Date.parse(dayStart(2)) - 1)).toBe(false);
    expect(isActiveAt(leaver, Date.parse(dayStart(2)))).toBe(true);
    expect(isActiveAt(leaver, Date.parse(dayStart(4)) - 1)).toBe(true);
    expect(isActiveAt(leaver, Date.parse(dayStart(4)))).toBe(false);
  });

  it('treats an open period as active forever after it starts', () => {
    const stayer = member('b', [[dayStart(3), null]]);
    expect(isActiveAt(stayer, Date.parse(dayStart(3)) + 365 * 24 * 3600 * 1000)).toBe(true);
    expect(isActiveAt(stayer, Date.parse(dayStart(2)))).toBe(false);
  });

  it('checks every period of a member who left and rejoined', () => {
    const rejoined = member('c', [
      [dayStart(1), dayStart(2)],
      [dayStart(4), null],
    ]);
    expect(isActiveAt(rejoined, Date.parse(atNoon(1)))).toBe(true);
    expect(isActiveAt(rejoined, Date.parse(atNoon(3)))).toBe(false);
    expect(isActiveAt(rejoined, Date.parse(atNoon(5)))).toBe(true);
    expect(hasLeft(rejoined)).toBe(false);
  });

  it('reports whether the latest period has ended', () => {
    expect(hasLeft(leaver)).toBe(true);
    expect(hasLeft(member('d'))).toBe(false);
    expect(hasLeft(member('e', []))).toBe(false);
  });
});

describe('memberMap and nameOf', () => {
  const members = memberMap(snapshot([member('aman'), member('riya', undefined, { displayName: 'Riya S' })]));

  it('indexes members by id', () => {
    expect([...members.keys()]).toEqual(['aman', 'riya']);
    expect(members.get('riya')?.displayName).toBe('Riya S');
  });

  it('resolves display names with sensible fallbacks', () => {
    expect(nameOf(members, 'riya')).toBe('Riya S');
    expect(nameOf(members, 'riya', 'riya')).toBe('You');
    expect(nameOf(members, 'riya', 'aman')).toBe('Riya S');
    expect(nameOf(members, 'ghost')).toBe('Someone');
    expect(nameOf(members, null)).toBe('Someone');
    expect(nameOf(members, null, 'aman')).toBe('Someone');
  });
});

describe('reportInputOf and reportOf', () => {
  const members = [
    member('aman'),
    member('riya'),
    member('neha', [[dayStart(4), null]]),
    member('karan', [
      [dayStart(1), dayStart(2)],
      [dayStart(5), null],
    ]),
  ];
  const expenses = [
    expense({ id: 'e1', amountMinor: 60000, paidByMemberId: 'aman', occurredAt: atNoon(3), category: 'STAY' }),
    expense({ id: 'e2', amountMinor: 40000, paidByMemberId: 'riya', occurredAt: atNoon(5), category: 'FOOD' }),
  ];
  const snap = snapshot(members, expenses);

  it('flattens member periods and carries the trip window', () => {
    const input = reportInputOf(snap);
    expect(input.memberIds).toEqual(['aman', 'riya', 'neha', 'karan']);
    expect(input.periods).toHaveLength(5);
    expect(input.periods.filter((p) => p.memberId === 'karan')).toEqual([
      { memberId: 'karan', activeFrom: dayStart(1), activeUntil: dayStart(2) },
      { memberId: 'karan', activeFrom: dayStart(5), activeUntil: null },
    ]);
    expect(input.window).toEqual(tripWindow(START, END, TZ));
    expect(input.startDate).toBe(START);
    expect(input.endDate).toBe(END);
    expect(input.timezone).toBe(TZ);
    expect(input.expenses).toBe(expenses);
  });

  it('splits only among members present at the time of each expense', () => {
    const report = reportOf(snap);
    expect(report.totalMinor).toBe(100000);
    expect(report.expenseCount).toBe(2);
    expect(report.dayCount).toBe(6);
    expect(report.members.aman.consumed).toBe(30000 + 10000);
    expect(report.members.riya.consumed).toBe(30000 + 10000);
    expect(report.members.neha.consumed).toBe(10000);
    expect(report.members.karan.consumed).toBe(10000);
    expect(report.members.aman.net).toBe(20000);
    expect(report.members.riya.net).toBe(0);
    const nets = Object.values(report.members).reduce((sum, m) => sum + m.net, 0);
    expect(nets).toBe(0);
  });

  it('buckets spending by trip day and category', () => {
    const report = reportOf(snap);
    expect(report.byDay.map((d) => d.totalMinor)).toEqual([0, 0, 60000, 0, 40000, 0]);
    expect(report.byCategory).toEqual([
      { category: 'STAY', totalMinor: 60000 },
      { category: 'FOOD', totalMinor: 40000 },
    ]);
    expect(report.biggestCategory).toBe('STAY');
  });
});
