import { describe, expect, it } from 'vitest';
import { computeLedger } from '../src/ledger';
import { simplifyDebts } from '../src/settle';
import { splitEqual, sumValues } from '../src/split';
import { deriveLegs, keyBetween, sortStops } from '../src/route';
import { tripWindow } from '../src/time';
import { DAY, expense, selected } from './helpers';

const members = ['aman', 'riya', 'karan', 'neha'];
const periods = [
  { memberId: 'aman', activeFrom: DAY(1, 0), activeUntil: null },
  { memberId: 'riya', activeFrom: DAY(1, 0), activeUntil: null },
  { memberId: 'karan', activeFrom: DAY(1, 0), activeUntil: DAY(5, 0) },
  { memberId: 'neha', activeFrom: DAY(4, 0), activeUntil: null },
];

describe('Section 5 edge cases', () => {
  it('late joiner is not charged for earlier expenses', () => {
    const dinner = expense({ amountMinor: 240000, paidByMemberId: 'riya', occurredAt: DAY(2) });
    const ledger = computeLedger({ memberIds: members, periods, expenses: [dinner], transfers: [] });
    expect(ledger.resolved.get(dinner.id)?.shares.neha).toBeUndefined();
    expect(ledger.members.neha.consumed).toBe(0);
    expect(ledger.resolved.get(dinner.id)?.shares).toEqual({ aman: 80000, riya: 80000, karan: 80000 });
  });

  it('admin can explicitly include a late joiner in an earlier expense', () => {
    const dinner = expense({
      amountMinor: 240000,
      paidByMemberId: 'riya',
      occurredAt: DAY(2),
      participants: [{ memberId: 'neha', kind: 'FORCED_IN' }],
    });
    const ledger = computeLedger({ memberIds: members, periods, expenses: [dinner], transfers: [] });
    expect(ledger.resolved.get(dinner.id)?.shares.neha).toBe(60000);
  });

  it('leaver is not charged after exit', () => {
    const boat = expense({ amountMinor: 160000, paidByMemberId: 'neha', occurredAt: DAY(5) });
    const ledger = computeLedger({ memberIds: members, periods, expenses: [boat], transfers: [] });
    const shares = ledger.resolved.get(boat.id)?.shares ?? {};
    expect(shares.karan).toBeUndefined();
    expect(Object.keys(shares).sort()).toEqual(['aman', 'neha', 'riya']);
  });

  it('partial split only affects selected people', () => {
    const scarves = expense({
      amountMinor: 270000,
      paidByMemberId: 'riya',
      occurredAt: DAY(6),
      scope: 'CUSTOM',
      participants: selected('riya', 'neha'),
    });
    const ledger = computeLedger({ memberIds: members, periods, expenses: [scarves], transfers: [] });
    expect(ledger.members.aman.net).toBe(0);
    expect(ledger.members.karan.net).toBe(0);
    expect(ledger.members.riya.net).toBe(135000);
    expect(ledger.members.neha.net).toBe(-135000);
  });

  it('payer share is not owed to self', () => {
    const lunch = expense({ amountMinor: 90000, paidByMemberId: 'aman', occurredAt: DAY(2) });
    const ledger = computeLedger({ memberIds: members, periods, expenses: [lunch], transfers: [] });
    expect(ledger.members.aman.net).toBe(60000);
    expect(ledger.plan.every((t) => t.fromMemberId !== t.toMemberId)).toBe(true);
    expect(ledger.plan.reduce((s, t) => s + t.amountMinor, 0)).toBe(60000);
  });

  it('shares always sum to total for amounts that do not divide evenly', () => {
    for (let i = 0; i < 1000; i++) {
      const total = Math.floor(Math.random() * 10_000_000);
      const count = 1 + Math.floor(Math.random() * 12);
      const ids = Array.from({ length: count }, (_, k) => `m${k}`);
      const shares = splitEqual(total, ids, `seed-${i}`);
      expect(sumValues(shares)).toBe(total);
      const values = Object.values(shares);
      expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1);
    }
  });

  it('cycle collapses to zero transfers', () => {
    const p = [
      { memberId: 'a', activeFrom: DAY(1, 0), activeUntil: null },
      { memberId: 'b', activeFrom: DAY(1, 0), activeUntil: null },
      { memberId: 'c', activeFrom: DAY(1, 0), activeUntil: null },
    ];
    const expenses = [
      expense({ amountMinor: 50000, paidByMemberId: 'b', scope: 'CUSTOM', participants: selected('a') }),
      expense({ amountMinor: 50000, paidByMemberId: 'c', scope: 'CUSTOM', participants: selected('b') }),
      expense({ amountMinor: 50000, paidByMemberId: 'a', scope: 'CUSTOM', participants: selected('c') }),
    ];
    const ledger = computeLedger({ memberIds: ['a', 'b', 'c'], periods: p, expenses, transfers: [] });
    expect(ledger.plan).toEqual([]);
  });

  it('insert between keeps order and copies mode', () => {
    const a = { id: 'a', orderKey: keyBetween(null, null) };
    const b = { id: 'b', orderKey: keyBetween(a.orderKey, null) };
    const c = { id: 'c', orderKey: keyBetween(a.orderKey, b.orderKey) };
    const sorted = sortStops([b, c, a]);
    expect(sorted.map((s) => s.id)).toEqual(['a', 'c', 'b']);
    const legs = [
      { fromStopId: 'a', toStopId: 'c', mode: 'CAR' },
      { fromStopId: 'c', toStopId: 'b', mode: 'CAR' },
    ];
    const slots = deriveLegs(sorted, legs);
    expect(slots.map((s) => `${s.from.id}${s.to.id}:${s.leg?.mode}`)).toEqual(['ac:CAR', 'cb:CAR']);
  });

  it('concurrent inserts into the same gap both survive in a stable order', () => {
    const a = { id: 'a', orderKey: keyBetween(null, null) };
    const b = { id: 'b', orderKey: keyBetween(a.orderKey, null) };
    const x = { id: 'x', orderKey: keyBetween(a.orderKey, b.orderKey) };
    const y = { id: 'y', orderKey: keyBetween(a.orderKey, b.orderKey) };
    expect(sortStops([y, b, x, a]).map((s) => s.id)).toEqual(['a', 'x', 'y', 'b']);
  });

  it('pre-trip bookings are shared by the people who start the trip', () => {
    const booking = expense({ amountMinor: 300000, paidByMemberId: 'aman', occurredAt: DAY(-10) });
    const window = tripWindow('2026-12-12', '2026-12-17', 'Asia/Kolkata');
    const ledger = computeLedger({ memberIds: members, periods, expenses: [booking], transfers: [], window });
    expect(ledger.resolved.get(booking.id)?.shares).toEqual({ aman: 100000, riya: 100000, karan: 100000 });
    const unclamped = computeLedger({ memberIds: members, periods, expenses: [booking], transfers: [] });
    expect(unclamped.resolved.get(booking.id)?.valid).toBe(false);
  });

  it('post-trip costs skip people who already left', () => {
    const photos = expense({ amountMinor: 90000, paidByMemberId: 'riya', occurredAt: DAY(9) });
    const window = tripWindow('2026-12-12', '2026-12-17', 'Asia/Kolkata');
    const ledger = computeLedger({ memberIds: members, periods, expenses: [photos], transfers: [], window });
    expect(Object.keys(ledger.resolved.get(photos.id)?.shares ?? {}).sort()).toEqual(['aman', 'neha', 'riya']);
  });

  it('mode change persists per leg', () => {
    const stops = [
      { id: 'a', orderKey: 'a0' },
      { id: 'b', orderKey: 'a1' },
      { id: 'c', orderKey: 'a2' },
    ];
    const legs = [
      { fromStopId: 'a', toStopId: 'b', mode: 'TRAIN' },
      { fromStopId: 'b', toStopId: 'c', mode: 'BUS' },
    ];
    const updated = legs.map((l) => (l.fromStopId === 'b' ? { ...l, mode: 'FLIGHT' } : l));
    const slots = deriveLegs(stops, updated);
    expect(slots.map((s) => s.leg?.mode)).toEqual(['TRAIN', 'FLIGHT']);
  });
});

describe('settlement', () => {
  it('exact DP beats greedy on grouped balances', () => {
    const result = simplifyDebts({ a: 90000, b: 60000, c: -50000, d: -40000, e: -30000, f: -30000 });
    expect(result.transfers).toHaveLength(4);
    expect(result.exact).toBe(true);
  });

  it('every plan clears all balances', () => {
    for (let round = 0; round < 200; round++) {
      const n = 2 + Math.floor(Math.random() * 10);
      const nets: Record<string, number> = {};
      let sum = 0;
      for (let i = 0; i < n - 1; i++) {
        const v = Math.floor(Math.random() * 200001) - 100000;
        nets[`m${i}`] = v;
        sum += v;
      }
      nets[`m${n - 1}`] = -sum;
      const { transfers } = simplifyDebts(nets);
      const after = { ...nets };
      for (const t of transfers) {
        after[t.fromMemberId] += t.amountMinor;
        after[t.toMemberId] -= t.amountMinor;
        expect(t.amountMinor).toBeGreaterThan(0);
      }
      expect(Object.values(after).every((v) => v === 0)).toBe(true);
      const nonZero = Object.values(nets).filter((v) => v !== 0).length;
      expect(transfers.length).toBeLessThanOrEqual(Math.max(0, nonZero - 1));
    }
  });

  it('falls back to greedy for very large groups', () => {
    const nets: Record<string, number> = {};
    for (let i = 0; i < 15; i++) nets[`c${i}`] = 3001 + i * 13;
    for (let i = 0; i < 14; i++) nets[`d${i}`] = -(2003 + i * 17);
    nets.last = -Object.values(nets).reduce((a, b) => a + b, 0);
    const result = simplifyDebts(nets);
    expect(result.exact).toBe(false);
    expect(result.transfers.length).toBeLessThanOrEqual(29);
  });

  it('rejects balances that do not add up to zero', () => {
    expect(() => simplifyDebts({ a: 100, b: -99 })).toThrow();
  });
});
