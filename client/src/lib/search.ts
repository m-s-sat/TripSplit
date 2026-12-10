import {
  MEMBER_COLORS,
  hash32,
  looksLikeEmail,
  normaliseEmail,
  normaliseUsername,
  type PublicUserDto,
  type TripSnapshot,
  type UserSearchDto,
  type UserSearchKind,
} from '@tripsplit/shared';

export const USERNAME_SEARCH_MIN_LENGTH = 2;
export const SEARCH_DEBOUNCE_MS = 300;
export const SEARCH_MAX_LENGTH = 254;

const SECONDS_PER_MINUTE = 60;

export type SearchKind = 'EMPTY' | 'USERNAME' | 'EMAIL' | 'PARTIAL_EMAIL' | 'TOO_SHORT';

export interface SearchIntent {
  kind: SearchKind;
  query: string;
}

export interface SearchableIntent {
  kind: UserSearchKind;
  query: string;
}

export interface SearchSelf {
  username: string | null;
  email: string | null;
}

export interface SearchResult {
  data: UserSearchDto | undefined;
  fresh: boolean;
  error: string | null;
}

export type SearchStatus =
  | { kind: 'IDLE' }
  | { kind: 'TOO_SHORT' }
  | { kind: 'PARTIAL_EMAIL' }
  | { kind: 'LOADING' }
  | { kind: 'ERROR'; message: string }
  | { kind: 'FOUND'; users: PublicUserDto[]; updating: boolean }
  | { kind: 'SELF' }
  | { kind: 'NO_USERNAME'; username: string }
  | { kind: 'NO_ACCOUNT'; email: string };

export function classifySearch(raw: string): SearchIntent {
  const handle = raw.trim().replace(/^@+/, '');
  if (handle.length === 0) return { kind: 'EMPTY', query: '' };
  if (handle.includes('@')) {
    const email = normaliseEmail(handle);
    return { kind: looksLikeEmail(email) ? 'EMAIL' : 'PARTIAL_EMAIL', query: email };
  }
  const username = normaliseUsername(handle);
  return { kind: username.length < USERNAME_SEARCH_MIN_LENGTH ? 'TOO_SHORT' : 'USERNAME', query: username };
}

export function searchableIntent(intent: SearchIntent): SearchableIntent | null {
  if (intent.kind === 'USERNAME' || intent.kind === 'EMAIL') return { kind: intent.kind, query: intent.query };
  return null;
}

export function sameIntent(a: SearchIntent, b: SearchIntent): boolean {
  return a.kind === b.kind && a.query === b.query;
}

export function searchStatus(intent: SearchIntent, result: SearchResult, self: SearchSelf): SearchStatus {
  const target = searchableIntent(intent);
  if (target === null) {
    if (intent.kind === 'TOO_SHORT') return { kind: 'TOO_SHORT' };
    if (intent.kind === 'PARTIAL_EMAIL') return { kind: 'PARTIAL_EMAIL' };
    return { kind: 'IDLE' };
  }
  if (target.kind === 'EMAIL' && self.email !== null && target.query === normaliseEmail(self.email)) return { kind: 'SELF' };
  if (result.error !== null) return { kind: 'ERROR', message: result.error };
  const data = result.data && result.data.kind === target.kind ? result.data : undefined;
  if (data && data.users.length > 0) return { kind: 'FOUND', users: data.users, updating: !result.fresh };
  if (!data || !result.fresh) return { kind: 'LOADING' };
  if (target.kind === 'EMAIL') return { kind: 'NO_ACCOUNT', email: target.query };
  if (self.username !== null && target.query === normaliseUsername(self.username)) return { kind: 'SELF' };
  return { kind: 'NO_USERNAME', username: target.query };
}

export function markUserInvited(data: UserSearchDto | undefined, userId: string, invitationId: string | null): UserSearchDto | undefined {
  if (!data || !data.users.some((user) => user.id === userId && user.invitationId !== invitationId)) return data;
  return { ...data, users: data.users.map((user) => (user.id === userId ? { ...user, invitationId } : user)) };
}

export function clearInvitation(data: UserSearchDto | undefined, invitationId: string): UserSearchDto | undefined {
  if (!data || !data.users.some((user) => user.invitationId === invitationId)) return data;
  return { ...data, users: data.users.map((user) => (user.invitationId === invitationId ? { ...user, invitationId: null } : user)) };
}

export function invitationFor(snapshot: Pick<TripSnapshot, 'invitations'>, userId: string): string | null {
  return snapshot.invitations.find((invitation) => invitation.invitee.id === userId)?.id ?? null;
}

export function inviteSentMessage(username: string): string {
  return `Invite sent to @${username}. They join once they accept.`;
}

export function peopleCount(count: number): string {
  return `${count} ${count === 1 ? 'person' : 'people'}`;
}

export function searchAnnouncement(status: SearchStatus): string {
  switch (status.kind) {
    case 'IDLE':
    case 'LOADING':
      return '';
    case 'TOO_SHORT':
      return `Type at least ${USERNAME_SEARCH_MIN_LENGTH} characters of a username`;
    case 'PARTIAL_EMAIL':
      return 'Keep typing the full email';
    case 'ERROR':
      return status.message;
    case 'FOUND':
      return status.updating ? '' : `${peopleCount(status.users.length)} found`;
    case 'SELF':
      return 'That is you, and you are already on this trip';
    case 'NO_USERNAME':
      return 'Username not found';
    case 'NO_ACCOUNT':
      return `No TripSplit account uses ${status.email}`;
  }
}

export function resendWait(seconds: number): string {
  if (seconds <= 0) return 'now';
  if (seconds < SECONDS_PER_MINUTE) return `in ${Math.ceil(seconds)} sec`;
  return `in ${Math.ceil(seconds / SECONDS_PER_MINUTE)} min`;
}

export function emailInviteNote(sent: boolean, waitSeconds: number): string {
  if (!sent) return 'Send them an email with a link to join this trip.';
  const wait = waitSeconds > 0 ? `You can send another ${resendWait(waitSeconds)}.` : 'You can send another now.';
  return `They get an email with a link to join this trip. ${wait}`;
}

export function secondsUntil(at: number, now: number): number {
  return Math.max(0, Math.ceil((at - now) / 1000));
}

export function avatarColor(seed: string): string {
  return MEMBER_COLORS[hash32(seed) % MEMBER_COLORS.length];
}
