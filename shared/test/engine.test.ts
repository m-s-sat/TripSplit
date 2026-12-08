import { describe, expect, it } from 'vitest';
import { ActivityIndex } from '../src/eligibility';
import { resolveExpense } from '../src/expense';
import { balancesAt, buildTimeline, computeLedger, countPairwiseDebts } from '../src/ledger';
import { formatMoney, minorToInput, parseAmountToMinor } from '../src/money';
import { buildReport, type ReportExpense } from '../src/report';
import { groupPlaces, optimiseOrder } from '../src/route';
import { splitByWeights } from '../src/split';
import { addDays, dayNumberOf, localDateOf, startOfLocalDay, zonedTimeToIso } from '../src/time';
import { DisjointSet } from '../src/dsu';
import { createExpenseSchema, createTripSchema, guestAuthSchema, updateMemberSchema } from '../src/schemas';
import { DAY } from './helpers';

const memberIds = ['aman', 'riya', 'karan', 'neha'];
const periods = [
  { memberId: 'aman', activeFrom: DAY(1, 0), activeUntil: null },
  { memberId: 'riya', activeFrom: DAY(1, 0), activeUntil: null },
  { memberId: 'karan', activeFrom: DAY(1, 0), activeUntil: null },
  { memberId: 'neha', activeFrom: DAY(4, 0), activeUntil: null },
];

function rajasthan(): ReportExpense[] {
  const base = { splitType: 'EQUAL' as const, scope: 'ALL' as const, isFixed: false, participants: [] };
  return [
    {
      ...base,
      id: 'hotel',
      category: 'STAY',
      amountMinor: 900000,
      paidByMemberId: 'aman',
      occurredAt: DAY(1, 9),
      isFixed: true,
      scope: 'CUSTOM',
      participants: ['aman', 'riya', 'karan'].map((memberId) => ({ memberId, kind: 'SELECTED' as const })),
    },
    { ...base, id: 'train', category: 'TRANSPORT', amountMinor: 225000, paidByMemberId: 'karan', occurredAt: DAY(1, 7) },
    { ...base, id: 'dinner', category: 'FOOD', amountMinor: 240000, paidByMemberId: 'riya', occurredAt: DAY(2, 21) },
    { ...base, id: 'fort', category: 'ACTIVITIES', amountMinor: 150000, paidByMemberId: 'aman', occurredAt: DAY(2, 11) },
    { ...base, id: 'cab', category: 'TRANSPORT', amountMinor: 320000, paidByMemberId: 'aman', occurredAt: DAY(3, 9) },
    { ...base, id: 'scooter', category: 'TRANSPORT', amountMinor: 120000, paidByMemberId: 'karan', occurredAt: DAY(4, 10) },
    { ...base, id: 'lunch', category: 'FOOD', amountMinor: 164000, paidByMemberId: 'neha', occurredAt: DAY(4, 14) },
    { ...base, id: 'bus', category: 'TRANSPORT', amountMinor: 200000, paidByMemberId: 'riya', occurredAt: DAY(5, 8) },
    { ...base, id: 'boat', category: 'ACTIVITIES', amountMinor: 160000, paidByMemberId: 'neha', occurredAt: DAY(5, 17) },
    {
      ...base,
      id: 'scarves',
      category: 'SHOPPING',
      amountMinor: 270000,
      paidByMemberId: 'riya',
      occurredAt: DAY(6, 12),
      scope: 'CUSTOM',
      participants: ['riya', 'neha'].map((memberId) => ({ memberId, kind: 'SELECTED' as const })),
    },
  ];
}

describe('Rajasthan sample scenario', () => {
  const expenses = rajasthan();
  const ledger = computeLedger({ memberIds, periods, expenses, transfers: [] });

  it('charges Neha only from Day 4', () => {
    for (const id of ['hotel', 'train', 'dinner', 'fort', 'cab']) {
      expect(ledger.resolved.get(id)?.shares.neha).toBeUndefined();
    }
    expect(ledger.resolved.get('scooter')?.shares).toEqual({ aman: 30000, riya: 30000, karan: 30000, neha: 30000 });
    expect(ledger.members.neha.consumed).toBe(296000);
  });

  it('balances add to zero and match the hand calculation', () => {
    const nets = Object.values(ledger.members).map((m) => m.net);
    expect(nets.reduce((a, b) => a + b, 0)).toBe(0);
    expect(ledger.members.neha.net).toBe(28000);
    expect(ledger.totalMinor).toBe(2749000);
    const cab = ledger.resolved.get('cab')?.shares ?? {};
    expect(Object.values(cab).sort()).toEqual([106666, 106667, 106667]);
  });

  it('settles with 3 transfers instead of 6 pairwise debts', () => {
    expect(ledger.plan).toHaveLength(3);
    expect(countPairwiseDebts(expenses, ledger.resolved)).toBe(6);
  });

  it('builds the report', () => {
    const report = buildReport({
      memberIds,
      periods,
      expenses,
      transfers: [],
      startDate: '2026-12-12',
      endDate: '2026-12-17',
      timezone: 'Asia/Kolkata',
    });
    expect(report.byDay.map((d) => d.totalMinor)).toEqual([1125000, 390000, 320000, 284000, 360000, 270000]);
    expect(report.byCategory[0]).toEqual({ category: 'STAY', totalMinor: 900000 });
    expect(report.biggestCategory).toBe('STAY');
    expect(report.plan).toHaveLength(3);
  });

  it('timeline gives balances at any point', () => {
    const timeline = buildTimeline({ memberIds, periods, expenses, transfers: [] }, ledger.resolved);
    const endOfDay1 = balancesAt(timeline, Date.parse(DAY(2, 0)));
    expect(endOfDay1).toEqual({ aman: 525000, riya: -375000, karan: -150000, neha: 0 });
    const beforeAll = balancesAt(timeline, Date.parse(DAY(0, 0)));
    expect(Object.values(beforeAll).every((v) => v === 0)).toBe(true);
  });

  it('recorded transfers reduce the remaining plan to nothing', () => {
    const transfers = ledger.plan.map((t, i) => ({
      id: `t${i}`,
      fromMemberId: t.fromMemberId,
      toMemberId: t.toMemberId,
      amountMinor: t.amountMinor,
      paidAt: DAY(7),
    }));
    const after = computeLedger({ memberIds, periods, expenses, transfers });
    expect(after.plan).toEqual([]);
    expect(Object.values(after.members).every((m) => m.net === 0)).toBe(true);
  });
});

describe('splits', () => {
  it('splits by weights with largest remainder', () => {
    const shares = splitByWeights(100000, { couple: 2, solo: 1 }, 'x');
    expect(shares).toEqual({ couple: 66667, solo: 33333 });
  });

  it('exact split must add up', () => {
    const activity = new ActivityIndex(periods);
    const good = resolveExpense(
      {
        id: 'x',
        amountMinor: 1000,
        occurredAt: DAY(4),
        paidByMemberId: 'aman',
        splitType: 'EXACT',
        scope: 'CUSTOM',
        isFixed: false,
        participants: [
          { memberId: 'aman', kind: 'SELECTED', exactMinor: 400 },
          { memberId: 'neha', kind: 'SELECTED', exactMinor: 600 },
        ],
      },
      memberIds,
      activity,
    );
    expect(good.valid).toBe(true);
    expect(good.shares).toEqual({ aman: 400, neha: 600 });
    const bad = resolveExpense(
      {
        id: 'y',
        amountMinor: 1000,
        occurredAt: DAY(4),
        paidByMemberId: 'aman',
        splitType: 'EXACT',
        scope: 'CUSTOM',
        isFixed: false,
        participants: [{ memberId: 'aman', kind: 'SELECTED', exactMinor: 400 }],
      },
      memberIds,
      activity,
    );
    expect(bad.valid).toBe(false);
  });

  it('flags exact splits that include someone who had not joined yet', () => {
    const activity = new ActivityIndex(periods);
    const result = resolveExpense(
      {
        id: 'z',
        amountMinor: 1000,
        occurredAt: DAY(2),
        paidByMemberId: 'aman',
        splitType: 'EXACT',
        scope: 'CUSTOM',
        isFixed: false,
        participants: [
          { memberId: 'aman', kind: 'SELECTED', exactMinor: 500 },
          { memberId: 'neha', kind: 'SELECTED', exactMinor: 500 },
        ],
      },
      memberIds,
      activity,
    );
    expect(result.valid).toBe(true);
    expect(result.needsReview).toBe(true);
  });

  it('rejoining members are charged in both stints only', () => {
    const activity = new ActivityIndex([
      { memberId: 'a', activeFrom: DAY(1, 0), activeUntil: DAY(3, 0) },
      { memberId: 'a', activeFrom: DAY(5, 0), activeUntil: null },
    ]);
    expect(activity.isActive('a', Date.parse(DAY(2)))).toBe(true);
    expect(activity.isActive('a', Date.parse(DAY(4)))).toBe(false);
    expect(activity.isActive('a', Date.parse(DAY(6)))).toBe(true);
  });
});

describe('money', () => {
  it('parses and formats without float errors', () => {
    expect(parseAmountToMinor('1,200.5')).toBe(120050);
    expect(parseAmountToMinor('0.1')).toBe(10);
    expect(parseAmountToMinor('1.234')).toBeNull();
    expect(parseAmountToMinor('abc')).toBeNull();
    expect(minorToInput(120050)).toBe('1200.50');
    expect(formatMoney(597333, 'INR')).toBe('₹5,973.33');
    expect(formatMoney(-2749000, 'INR')).toBe('−₹27,490');
    expect(formatMoney(5000, 'INR', { signed: true })).toBe('+₹50');
  });
});

describe('time', () => {
  it('handles trip days in the trip time zone', () => {
    expect(startOfLocalDay('2026-12-15', 'Asia/Kolkata')).toBe('2026-12-14T18:30:00.000Z');
    expect(zonedTimeToIso('2026-12-15', '12:00', 'Asia/Kolkata')).toBe('2026-12-15T06:30:00.000Z');
    expect(localDateOf('2026-12-14T19:00:00.000Z', 'Asia/Kolkata')).toBe('2026-12-15');
    expect(dayNumberOf('2026-12-14T19:00:00.000Z', '2026-12-12', 'Asia/Kolkata')).toBe(4);
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(zonedTimeToIso('2026-03-29', '12:00', 'Europe/London')).toBe('2026-03-29T11:00:00.000Z');
  });
});

describe('route', () => {
  it('Held-Karp finds the shortest order with fixed ends', () => {
    const points = [
      { id: 'delhi', lat: 28.6139, lng: 77.209 },
      { id: 'pushkar', lat: 26.4897, lng: 74.5511 },
      { id: 'jaipur', lat: 26.9124, lng: 75.7873 },
      { id: 'ajmer', lat: 26.4499, lng: 74.6399 },
      { id: 'udaipur', lat: 24.5854, lng: 73.7125 },
    ];
    const result = optimiseOrder(points);
    expect(result.order).toEqual(['delhi', 'jaipur', 'ajmer', 'pushkar', 'udaipur']);
    expect(result.km).toBeLessThan(result.currentKm);
  });

  it('groups repeat visits with DSU', () => {
    const groups = groupPlaces([
      { id: '1', name: 'Jaipur', lat: 26.9124, lng: 75.7873 },
      { id: '2', name: 'Pushkar', lat: 26.4897, lng: 74.5511 },
      { id: '3', name: 'Jaipur Railway Station', lat: null, lng: null },
      { id: '4', name: 'Hawa Mahal', lat: 26.9239, lng: 75.8267 },
    ]);
    expect(groups.get('1')).toBe(groups.get('3'));
    expect(groups.get('1')).not.toBe(groups.get('2'));
    expect(groups.get('4')).not.toBe(groups.get('2'));
  });

  it('DSU unions and finds', () => {
    const dsu = new DisjointSet();
    dsu.union('a', 'b');
    dsu.union('c', 'd');
    dsu.union('b', 'd');
    expect(dsu.connected('a', 'c')).toBe(true);
    dsu.add('e');
    expect(dsu.groups()).toHaveLength(2);
  });
});

describe('schemas', () => {
  it('validates trips and expenses', () => {
    expect(
      createTripSchema.safeParse({
        name: 'X',
        originLabel: 'A',
        destinationLabel: 'B',
        startDate: '2026-12-12',
        endDate: '2026-12-10',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
      }).success,
    ).toBe(false);
    expect(
      createTripSchema.safeParse({
        name: 'X',
        originLabel: 'A',
        destinationLabel: 'B',
        startDate: '2026-12-12',
        endDate: '2026-12-17',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
      }).success,
    ).toBe(true);
    const exactBad = createExpenseSchema.safeParse({
      title: 'T',
      amountMinor: 1000,
      category: 'FOOD',
      occurredAt: DAY(1),
      paidByMemberId: 'a',
      splitType: 'EXACT',
      scope: 'CUSTOM',
      participants: [{ memberId: 'a', kind: 'SELECTED', exactMinor: 900 }],
    });
    expect(exactBad.success).toBe(false);
  });

  it('keeps friendly messages and paths for missing fields', () => {
    const result = guestAuthSchema.safeParse({});
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => [issue.path.join('.'), issue.message])).toEqual([['name', 'Required']]);
    const trip = createTripSchema.safeParse({
      name: 'X',
      originLabel: 'A',
      destinationLabel: 'B',
      startDate: '2026-12-12',
      endDate: '2026-12-10',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });
    expect(trip.error?.issues[0]?.path).toEqual(['endDate']);
  });

  it('accepts client generated expense ids and defaults isFixed', () => {
    const base = {
      title: 'T',
      amountMinor: 1000,
      category: 'FOOD',
      occurredAt: DAY(1),
      paidByMemberId: 'a',
      splitType: 'EQUAL',
      scope: 'ALL',
      participants: [],
    };
    const parsed = createExpenseSchema.safeParse({ ...base, id: '3f2b8c1e-9a4d-4e7b-8c2f-1d5e6a7b8c9d' });
    expect(parsed.success).toBe(true);
    expect(parsed.data?.isFixed).toBe(false);
    expect(createExpenseSchema.safeParse({ ...base, id: 'not-a-uuid' }).success).toBe(false);
  });

  it('requires a version on member updates', () => {
    expect(updateMemberSchema.safeParse({ displayName: 'Neha' }).success).toBe(false);
    expect(updateMemberSchema.safeParse({ displayName: 'Neha', version: 2 }).success).toBe(true);
    expect(updateMemberSchema.safeParse({ role: 'ADMIN', version: -1 }).success).toBe(false);
  });
});
