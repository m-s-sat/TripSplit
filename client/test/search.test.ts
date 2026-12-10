import { describe, expect, it } from 'vitest';
import { MEMBER_COLORS, type PublicUserDto, type UserSearchDto } from '@tripsplit/shared';
import {
  SEARCH_DEBOUNCE_MS,
  USERNAME_SEARCH_MIN_LENGTH,
  avatarColor,
  classifySearch,
  clearInvitation,
  emailInviteNote,
  invitationFor,
  inviteSentMessage,
  markUserInvited,
  peopleCount,
  resendWait,
  sameIntent,
  searchAnnouncement,
  searchStatus,
  searchableIntent,
  secondsUntil,
  type SearchResult,
  type SearchSelf,
} from '@/lib/search';

const NOBODY: SearchSelf = { username: null, email: null };
const ME: SearchSelf = { username: 'meera', email: 'Meera@Example.com' };

function user(id: string, overrides: Partial<PublicUserDto> = {}): PublicUserDto {
  return { id, username: id, name: id.charAt(0).toUpperCase() + id.slice(1), inTrip: false, invitationId: null, ...overrides };
}

function found(kind: UserSearchDto['kind'], query: string, users: PublicUserDto[]): UserSearchDto {
  return { kind, query, users };
}

function result(data: UserSearchDto | undefined, fresh = true, error: string | null = null): SearchResult {
  return { data, fresh, error };
}

describe('classifySearch', () => {
  it('treats blank input and a lone @ as empty', () => {
    expect(classifySearch('')).toEqual({ kind: 'EMPTY', query: '' });
    expect(classifySearch('   ')).toEqual({ kind: 'EMPTY', query: '' });
    expect(classifySearch('@')).toEqual({ kind: 'EMPTY', query: '' });
    expect(classifySearch(' @@ ')).toEqual({ kind: 'EMPTY', query: '' });
  });

  it('needs at least two username characters before searching', () => {
    expect(USERNAME_SEARCH_MIN_LENGTH).toBe(2);
    expect(classifySearch('r')).toEqual({ kind: 'TOO_SHORT', query: 'r' });
    expect(classifySearch('@R')).toEqual({ kind: 'TOO_SHORT', query: 'r' });
    expect(classifySearch('ri')).toEqual({ kind: 'USERNAME', query: 'ri' });
  });

  it('normalises usernames by trimming, dropping leading @ and lowercasing', () => {
    expect(classifySearch('  @Riya.Sharma ')).toEqual({ kind: 'USERNAME', query: 'riya.sharma' });
    expect(classifySearch('@@neha_k')).toEqual({ kind: 'USERNAME', query: 'neha_k' });
  });

  it('recognises a complete email address and normalises it', () => {
    expect(classifySearch(' Riya@Example.COM ')).toEqual({ kind: 'EMAIL', query: 'riya@example.com' });
    expect(classifySearch('a.b+trip@mail.co.in')).toEqual({ kind: 'EMAIL', query: 'a.b+trip@mail.co.in' });
  });

  it('marks text with an @ that is not yet a full email as partial', () => {
    expect(classifySearch('riya@')).toEqual({ kind: 'PARTIAL_EMAIL', query: 'riya@' });
    expect(classifySearch('riya@gmail')).toEqual({ kind: 'PARTIAL_EMAIL', query: 'riya@gmail' });
    expect(classifySearch('riya@gmail.c')).toEqual({ kind: 'PARTIAL_EMAIL', query: 'riya@gmail.c' });
    expect(classifySearch('riya@@gmail.com').kind).toBe('PARTIAL_EMAIL');
  });

  it('ignores a leading handle @ in front of an email', () => {
    expect(classifySearch('@riya@gmail.com')).toEqual({ kind: 'EMAIL', query: 'riya@gmail.com' });
  });
});

describe('searchableIntent and sameIntent', () => {
  it('only lets usernames and full emails through to the server', () => {
    expect(searchableIntent(classifySearch('riya'))).toEqual({ kind: 'USERNAME', query: 'riya' });
    expect(searchableIntent(classifySearch('riya@gmail.com'))).toEqual({ kind: 'EMAIL', query: 'riya@gmail.com' });
    expect(searchableIntent(classifySearch(''))).toBeNull();
    expect(searchableIntent(classifySearch('r'))).toBeNull();
    expect(searchableIntent(classifySearch('riya@gm'))).toBeNull();
  });

  it('compares kind and query', () => {
    expect(sameIntent(classifySearch('@Riya'), classifySearch('riya '))).toBe(true);
    expect(sameIntent(classifySearch('riya'), classifySearch('riyaa'))).toBe(false);
    expect(sameIntent(classifySearch('ri'), classifySearch('r'))).toBe(false);
  });

  it('debounces for about 300 ms', () => {
    expect(SEARCH_DEBOUNCE_MS).toBe(300);
  });
});

describe('searchStatus', () => {
  it('reports the local states without touching the server', () => {
    expect(searchStatus(classifySearch(''), result(undefined), NOBODY)).toEqual({ kind: 'IDLE' });
    expect(searchStatus(classifySearch('r'), result(undefined), NOBODY)).toEqual({ kind: 'TOO_SHORT' });
    expect(searchStatus(classifySearch('riya@g'), result(undefined), NOBODY)).toEqual({ kind: 'PARTIAL_EMAIL' });
  });

  it('shows loading until the first answer for this kind of search arrives', () => {
    expect(searchStatus(classifySearch('riya'), result(undefined, false), NOBODY)).toEqual({ kind: 'LOADING' });
    const emailAnswer = found('EMAIL', 'riya@gmail.com', [user('riya')]);
    expect(searchStatus(classifySearch('riya'), result(emailAnswer, false), NOBODY)).toEqual({ kind: 'LOADING' });
  });

  it('keeps showing earlier results of the same kind while a new search runs', () => {
    const previous = found('USERNAME', 'ri', [user('riya'), user('rishi')]);
    expect(searchStatus(classifySearch('riy'), result(previous, false), NOBODY)).toEqual({
      kind: 'FOUND',
      users: previous.users,
      updating: true,
    });
  });

  it('returns fresh results', () => {
    const answer = found('USERNAME', 'riya', [user('riya')]);
    expect(searchStatus(classifySearch('riya'), result(answer), NOBODY)).toEqual({ kind: 'FOUND', users: answer.users, updating: false });
  });

  it('says the username was not found only for a fresh empty answer', () => {
    const empty = found('USERNAME', 'zed', []);
    expect(searchStatus(classifySearch('zed'), result(empty), NOBODY)).toEqual({ kind: 'NO_USERNAME', username: 'zed' });
    expect(searchStatus(classifySearch('zedd'), result(empty, false), NOBODY)).toEqual({ kind: 'LOADING' });
  });

  it('offers an email invite when no account uses the email', () => {
    const empty = found('EMAIL', 'new@friend.com', []);
    expect(searchStatus(classifySearch('New@Friend.com'), result(empty), NOBODY)).toEqual({ kind: 'NO_ACCOUNT', email: 'new@friend.com' });
  });

  it('never offers an invite for a stale empty email answer', () => {
    const empty = found('EMAIL', 'new@friend.co', []);
    expect(searchStatus(classifySearch('new@friend.com'), result(empty, false), NOBODY)).toEqual({ kind: 'LOADING' });
  });

  it('recognises the viewer by email straight away and by exact username when nothing else matched', () => {
    expect(searchStatus(classifySearch('meera@example.com'), result(undefined, false), ME)).toEqual({ kind: 'SELF' });
    expect(searchStatus(classifySearch('@Meera'), result(found('USERNAME', 'meera', [])), ME)).toEqual({ kind: 'SELF' });
    const others = found('USERNAME', 'meera', [user('meera.k')]);
    expect(searchStatus(classifySearch('meera'), result(others), ME).kind).toBe('FOUND');
  });

  it('surfaces errors for searchable input', () => {
    expect(searchStatus(classifySearch('riya'), result(undefined, false, 'Cannot reach TripSplit'), NOBODY)).toEqual({
      kind: 'ERROR',
      message: 'Cannot reach TripSplit',
    });
    expect(searchStatus(classifySearch('r'), result(undefined, false, 'boom'), NOBODY)).toEqual({ kind: 'TOO_SHORT' });
  });
});

describe('searchAnnouncement', () => {
  it('announces result counts and states', () => {
    expect(searchAnnouncement({ kind: 'FOUND', users: [user('riya')], updating: false })).toBe('1 person found');
    expect(searchAnnouncement({ kind: 'FOUND', users: [user('riya'), user('rishi')], updating: false })).toBe('2 people found');
    expect(searchAnnouncement({ kind: 'NO_USERNAME', username: 'zed' })).toBe('Username not found');
    expect(searchAnnouncement({ kind: 'NO_ACCOUNT', email: 'new@friend.com' })).toBe('No TripSplit account uses new@friend.com');
    expect(searchAnnouncement({ kind: 'PARTIAL_EMAIL' })).toBe('Keep typing the full email');
    expect(searchAnnouncement({ kind: 'TOO_SHORT' })).toBe('Type at least 2 characters of a username');
    expect(searchAnnouncement({ kind: 'ERROR', message: 'Nope' })).toBe('Nope');
    expect(searchAnnouncement({ kind: 'SELF' })).toContain('That is you');
  });

  it('stays quiet while loading or refreshing so typing is not noisy', () => {
    expect(searchAnnouncement({ kind: 'IDLE' })).toBe('');
    expect(searchAnnouncement({ kind: 'LOADING' })).toBe('');
    expect(searchAnnouncement({ kind: 'FOUND', users: [user('riya')], updating: true })).toBe('');
  });

  it('never uses an em dash', () => {
    const texts = [
      searchAnnouncement({ kind: 'SELF' }),
      searchAnnouncement({ kind: 'NO_ACCOUNT', email: 'a@b.co' }),
      searchAnnouncement({ kind: 'TOO_SHORT' }),
    ];
    for (const text of texts) expect(text).not.toContain(String.fromCodePoint(0x2014));
  });
});

describe('cooldown helpers', () => {
  it('counts whole seconds left and never goes negative', () => {
    expect(secondsUntil(10_000, 0)).toBe(10);
    expect(secondsUntil(10_001, 0)).toBe(11);
    expect(secondsUntil(5_000, 9_000)).toBe(0);
  });

  it('words the wait in seconds under a minute and minutes after that', () => {
    expect(resendWait(0)).toBe('now');
    expect(resendWait(-3)).toBe('now');
    expect(resendWait(1)).toBe('in 1 sec');
    expect(resendWait(59)).toBe('in 59 sec');
    expect(resendWait(60)).toBe('in 1 min');
    expect(resendWait(61)).toBe('in 2 min');
    expect(resendWait(600)).toBe('in 10 min');
  });

  it('explains the invite before and after sending', () => {
    expect(emailInviteNote(false, 0)).toBe('Send them an email with a link to join this trip.');
    expect(emailInviteNote(true, 600)).toBe('They get an email with a link to join this trip. You can send another in 10 min.');
    expect(emailInviteNote(true, 0)).toBe('They get an email with a link to join this trip. You can send another now.');
  });
});

describe('invite state in search results', () => {
  it('marks only the invited person as invited', () => {
    const data = found('USERNAME', 'ri', [user('riya'), user('rishi')]);
    const next = markUserInvited(data, 'riya', 'inv-1');
    expect(next?.users.map((u) => u.invitationId)).toEqual(['inv-1', null]);
    expect(next?.users.map((u) => u.inTrip)).toEqual([false, false]);
    expect(data.users[0].invitationId).toBeNull();
  });

  it('returns the same object when nothing changes', () => {
    const data = found('USERNAME', 'ri', [user('riya', { invitationId: 'inv-1' })]);
    expect(markUserInvited(data, 'riya', 'inv-1')).toBe(data);
    expect(markUserInvited(data, 'someone-else', 'inv-2')).toBe(data);
    expect(markUserInvited(undefined, 'riya', 'inv-1')).toBeUndefined();
  });

  it('clears a cancelled invite and leaves other rows alone', () => {
    const data = found('USERNAME', 'ri', [user('riya', { invitationId: 'inv-1' }), user('rishi', { invitationId: 'inv-2' })]);
    const next = clearInvitation(data, 'inv-1');
    expect(next?.users.map((u) => u.invitationId)).toEqual([null, 'inv-2']);
    expect(clearInvitation(data, 'missing')).toBe(data);
    expect(clearInvitation(undefined, 'inv-1')).toBeUndefined();
  });

  it('finds the pending invite for a person in the snapshot', () => {
    const pending = {
      id: 'inv-9',
      invitee: { id: 'riya', name: 'Riya', username: 'riya' },
      invitedBy: 'Aman',
      activeFrom: '2026-12-12T00:00:00.000Z',
      createdAt: '2026-12-01T00:00:00.000Z',
      expiresAt: '2026-12-31T00:00:00.000Z',
      canCancel: true,
    };
    expect(invitationFor({ invitations: [pending] }, 'riya')).toBe('inv-9');
    expect(invitationFor({ invitations: [pending] }, 'rishi')).toBeNull();
    expect(invitationFor({ invitations: [] }, 'riya')).toBeNull();
  });

  it('says the invite needs an answer before they join', () => {
    expect(inviteSentMessage('riya')).toBe('Invite sent to @riya. They join once they accept.');
  });
});

describe('display helpers', () => {
  it('picks a stable member colour per user', () => {
    expect(MEMBER_COLORS).toContain(avatarColor('user-1'));
    expect(avatarColor('user-1')).toBe(avatarColor('user-1'));
  });

  it('pluralises people', () => {
    expect(peopleCount(1)).toBe('1 person');
    expect(peopleCount(0)).toBe('0 people');
    expect(peopleCount(6)).toBe('6 people');
  });
});
