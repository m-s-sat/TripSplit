import { describe, expect, it } from 'vitest';
import type { MemberDto, MemberLedger } from '@tripsplit/shared';
import { pickableMembers, withExitedExcluded } from '@/components/trip/expense/payload';
import { LAST_ACCOUNT, LAST_ADMIN, activeMembers, exitBalanceReason, exitBlockReason, exitDoneMessage, isExited } from '@/lib/exit';
import { member, snapshot } from './fixtures';

const EXITED_AT = '2026-12-20T10:00:00.000Z';

function ledgerOf(nets: Record<string, number>): Record<string, MemberLedger> {
  return Object.fromEntries(Object.entries(nets).map(([id, net]) => [id, { paid: 0, consumed: 0, sent: 0, received: 0, net }]));
}

function tripWith(members: MemberDto[], nets: Record<string, number> = {}) {
  return { ...snapshot(members), ledger: ledgerOf(nets) };
}

const admin = (id: string, overrides: Partial<MemberDto> = {}) => member(id, undefined, { role: 'ADMIN', ...overrides });

describe('exit rules', () => {
  it('asks people who owe or are owed to settle first', () => {
    expect(exitBalanceReason(0, 'INR')).toBeNull();
    expect(exitBalanceReason(-50000, 'INR')).toBe('You still owe ₹500. Settle up before exiting this trip.');
    expect(exitBalanceReason(25000, 'INR')).toBe('You are still owed ₹250. Settle up before exiting this trip.');
    expect(exitBlockReason(tripWith([member('riya'), admin('aman')], { riya: -50000, aman: 50000 }), 'riya')).toBe(
      'You still owe ₹500. Settle up before exiting this trip.',
    );
  });

  it('lets settled members exit', () => {
    expect(exitBlockReason(tripWith([member('riya'), admin('aman')], { riya: 0, aman: 0 }), 'riya')).toBeNull();
    expect(exitBlockReason(tripWith([member('riya'), admin('aman')]), 'riya')).toBeNull();
  });

  it('lets an admin exit when another admin stays', () => {
    expect(exitBlockReason(tripWith([admin('aman'), admin('neha', { userId: null })]), 'aman')).toBeNull();
  });

  it('asks the last admin to hand over first', () => {
    expect(exitBlockReason(tripWith([admin('aman'), member('riya')]), 'aman')).toBe(LAST_ADMIN);
    expect(exitBlockReason(tripWith([admin('aman'), member('riya'), admin('neha', { exitedAt: EXITED_AT })]), 'aman')).toBe(LAST_ADMIN);
  });

  it('tells the only account holder to delete the trip instead', () => {
    expect(exitBlockReason(tripWith([admin('aman'), member('guest', undefined, { userId: null })]), 'aman')).toBe(LAST_ACCOUNT);
    expect(exitBlockReason(tripWith([admin('aman'), member('riya', undefined, { exitedAt: EXITED_AT })]), 'aman')).toBe(LAST_ACCOUNT);
  });

  it('checks the balance before the admin rules', () => {
    expect(exitBlockReason(tripWith([admin('aman'), member('riya')], { aman: 100 }), 'aman')).toContain('You are still owed');
  });

  it('confirms the exit and spots exited members', () => {
    expect(exitDoneMessage('Goa')).toBe('You exited Goa');
    const people = [member('riya'), member('neha', undefined, { exitedAt: EXITED_AT })];
    expect(people.map(isExited)).toEqual([false, true]);
    expect(activeMembers(people).map((m) => m.id)).toEqual(['riya']);
  });
});

describe('expenses with exited members', () => {
  const people = [member('riya'), member('neha', undefined, { exitedAt: EXITED_AT }), member('aman')];

  it('offers only people still on the trip for new expenses', () => {
    expect(pickableMembers(people).map((m) => m.id)).toEqual(['riya', 'aman']);
  });

  it('keeps exited people who are already on an expense being edited', () => {
    const editing = {
      paidByMemberId: 'riya',
      participants: [{ memberId: 'neha', kind: 'SELECTED' as const, exactMinor: null, weight: null }],
    };
    expect(pickableMembers(people, editing).map((m) => m.id)).toEqual(['riya', 'neha', 'aman']);
    expect(pickableMembers(people, { paidByMemberId: 'riya', participants: [] }).map((m) => m.id)).toEqual(['riya', 'aman']);
  });

  it('leaves exited people out of new splits explicitly', () => {
    expect(withExitedExcluded([], people)).toEqual([{ memberId: 'neha', kind: 'EXCLUDED' }]);
    const listed = [{ memberId: 'neha', kind: 'EXCLUDED' as const }];
    expect(withExitedExcluded(listed, people)).toBe(listed);
    const forced = [{ memberId: 'aman', kind: 'FORCED_IN' as const }];
    expect(withExitedExcluded(forced, people)).toEqual([...forced, { memberId: 'neha', kind: 'EXCLUDED' }]);
    const none = [{ memberId: 'riya', kind: 'SELECTED' as const }];
    expect(withExitedExcluded(none, [member('riya')])).toBe(none);
  });
});
