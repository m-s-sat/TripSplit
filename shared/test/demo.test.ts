import { describe, expect, it } from 'vitest';
import {
  DEMO_EXPENSES,
  DEMO_LEGS,
  DEMO_MEMBERS,
  DEMO_STOPS,
  DEMO_TRANSFERS,
  DEMO_TRIP,
  demoDayStart,
  demoInstant,
  demoStartDate,
} from '../src/demo';
import { computeLedger } from '../src/ledger';
import { estimateMinutes, itineraryWarnings, roadKm } from '../src/route';
import type { ExpenseCore } from '../src/types';

const start = demoStartDate('2026-12-07');

function demoInput() {
  const memberIds = DEMO_MEMBERS.map((m) => m.key);
  const periods = DEMO_MEMBERS.map((m) => ({
    memberId: m.key,
    activeFrom: demoDayStart(start, m.joinDay),
    activeUntil: m.leaveAfterDay === null ? null : demoDayStart(start, m.leaveAfterDay + 1),
  }));
  const expenses: ExpenseCore[] = DEMO_EXPENSES.map((e) => ({
    id: e.key,
    amountMinor: e.amountMinor,
    occurredAt: demoInstant(start, e.day, e.time),
    paidByMemberId: e.paidBy,
    splitType: e.splitType,
    scope: e.scope,
    isFixed: e.isFixed,
    participants: e.participants.map((p) => ({ memberId: p.member, kind: p.kind })),
  }));
  const transfers = DEMO_TRANSFERS.map((t, i) => ({
    id: `t${i}`,
    fromMemberId: t.from,
    toMemberId: t.to,
    amountMinor: t.amountMinor,
    paidAt: demoInstant(start, t.day, t.time),
  }));
  return { memberIds, periods, expenses, transfers };
}

describe('demo scenario', () => {
  it('ends the day before the visitor arrives', () => {
    expect(start).toBe('2026-12-01');
    expect(demoDayStart(start, DEMO_TRIP.dayCount + 1)).toBe(demoDayStart('2026-12-07', 1));
  });

  it('charges the late joiner and the early leaver correctly', () => {
    const ledger = computeLedger(demoInput());
    for (const key of ['train', 'hotel', 'fort', 'dinner', 'cab']) {
      expect(ledger.resolved.get(key)?.shares.neha).toBeUndefined();
    }
    expect(ledger.resolved.get('farewell')?.shares.karan).toBeUndefined();
    expect(ledger.resolved.get('farewell')?.shares).toEqual({ aman: 60000, riya: 60000, neha: 60000 });
    expect(ledger.resolved.get('boat')?.shares.karan).toBe(40000);
  });

  it('balances clear with at most three payments', () => {
    const ledger = computeLedger(demoInput());
    expect(ledger.totalMinor).toBe(2929000);
    expect(Object.values(ledger.members).reduce((sum, m) => sum + m.net, 0)).toBe(0);
    expect(ledger.members.karan.sent).toBe(100000);
    expect(ledger.plan.length).toBeLessThanOrEqual(3);
  });

  it('has a believable itinerary with no warnings', () => {
    const byKey = new Map(DEMO_STOPS.map((s) => [s.key, s]));
    const slots = DEMO_LEGS.map((leg) => {
      const from = byKey.get(leg.from);
      const to = byKey.get(leg.to);
      if (!from || !to) throw new Error('missing stop');
      return {
        from: { id: from.key, name: from.name, departAt: from.depart ? demoInstant(start, from.depart[0], from.depart[1]) : null },
        to: { id: to.key, name: to.name, arriveAt: to.arrive ? demoInstant(start, to.arrive[0], to.arrive[1]) : null },
        minutes: estimateMinutes(roadKm(from, to), leg.mode),
      };
    });
    expect(itineraryWarnings(slots)).toEqual([]);
  });
});
