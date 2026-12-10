import { formatMoney, type MemberDto, type TripSnapshot } from '@tripsplit/shared';

export const LAST_ADMIN = 'A trip needs at least one admin. Make someone else an admin first.';
export const LAST_ACCOUNT = 'You are the only person on this trip with an account. Delete the trip instead once everyone is settled.';

export const EXIT_POINTS = [
  'You lose access to the route, expenses and balances, and the trip leaves your list.',
  'Your name stays on past expenses and payments so the totals still add up.',
  'You can come back if someone on the trip invites you again.',
];

export function isExited(member: Pick<MemberDto, 'exitedAt'>): boolean {
  return member.exitedAt !== null;
}

export function activeMembers<T extends Pick<MemberDto, 'exitedAt'>>(members: readonly T[]): T[] {
  return members.filter((member) => member.exitedAt === null);
}

export function exitBalanceReason(net: number, currency: string): string | null {
  if (net === 0) return null;
  const amount = formatMoney(Math.abs(net), currency);
  return net < 0
    ? `You still owe ${amount}. Settle up before exiting this trip.`
    : `You are still owed ${amount}. Settle up before exiting this trip.`;
}

export function exitBlockReason(snapshot: Pick<TripSnapshot, 'members' | 'ledger' | 'trip'>, meId: string): string | null {
  const own = exitBalanceReason(snapshot.ledger[meId]?.net ?? 0, snapshot.trip.currency);
  if (own) return own;
  const me = snapshot.members.find((member) => member.id === meId);
  if (!me || me.role !== 'ADMIN') return null;
  const others = snapshot.members.filter((member) => member.id !== meId && member.exitedAt === null);
  if (others.some((member) => member.role === 'ADMIN')) return null;
  return others.some((member) => member.userId !== null) ? LAST_ADMIN : LAST_ACCOUNT;
}

export function exitDoneMessage(tripName: string): string {
  return `You exited ${tripName}`;
}
