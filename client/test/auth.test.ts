import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountDto, SessionDto } from '@tripsplit/shared';
import { API_URL } from '@/lib/config';
import { AuthStore, LEGACY_SESSION_KEY, noticeFor } from '@/lib/auth';
import { headersOf, jsonResponse, routeOf, stubFetch } from './http';

const HINT_KEY = 'tripsplit.signed-in';
const MINUTE_MS = 60_000;
const NOW = new Date('2026-12-10T10:00:00.000Z');

class MemoryStorage {
  readonly items = new Map<string, string>();

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.items.set(key, String(value));
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }
}

class FakeChannel {
  static instances: FakeChannel[] = [];
  readonly sent: unknown[] = [];
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;

  constructor(readonly name: string) {
    FakeChannel.instances.push(this);
  }

  postMessage(message: unknown): void {
    this.sent.push(message);
  }

  close(): void {
    return;
  }

  deliver(data: unknown): void {
    this.onmessage?.(new MessageEvent('message', { data }));
  }
}

function installWindow(entries: Record<string, string> = {}): MemoryStorage {
  const storage = new MemoryStorage();
  for (const [key, value] of Object.entries(entries)) storage.items.set(key, value);
  vi.stubGlobal('window', { localStorage: storage });
  return storage;
}

function account(overrides: Partial<AccountDto> = {}): AccountDto {
  return {
    id: 'u-riya',
    name: 'Riya',
    upiId: null,
    username: 'riya',
    email: 'riya@example.com',
    hasPassword: true,
    googleLinked: false,
    createdAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

function session(token = 'access-1', overrides: Partial<SessionDto> = {}): SessionDto {
  return {
    accessToken: token,
    expiresAt: new Date(Date.now() + 15 * MINUTE_MS).toISOString(),
    mergedTrips: 0,
    user: account(),
    ...overrides,
  };
}

function errorBody(code: string) {
  return { error: { code, message: code } };
}

function channel(): FakeChannel {
  const latest = FakeChannel.instances.at(-1);
  if (!latest) throw new Error('expected a broadcast channel');
  return latest;
}

beforeEach(() => {
  FakeChannel.instances = [];
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(NOW);
  vi.stubGlobal('BroadcastChannel', FakeChannel);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('AuthStore start', () => {
  it('stays on the server snapshot until started', () => {
    const store = new AuthStore();
    expect(store.getSnapshot()).toEqual({ status: 'loading', user: null, notice: null });
    expect(store.getServerSnapshot()).toEqual({ status: 'loading', user: null, notice: null });
    store.start();
    expect(store.getSnapshot().status).toBe('loading');
  });

  it('starts anonymous without a signed in hint and only once', () => {
    installWindow();
    const calls = stubFetch(() => jsonResponse(200, session()));
    const store = new AuthStore();
    store.start();
    store.start();
    expect(store.getSnapshot()).toEqual({ status: 'anonymous', user: null, notice: null });
    expect(calls).toHaveLength(0);
    expect(FakeChannel.instances).toHaveLength(1);
    expect(channel().name).toBe('tripsplit.auth');
  });

  it('restores the session from the refresh cookie when the hint is set', async () => {
    installWindow({ [HINT_KEY]: '1' });
    const calls = stubFetch(() => jsonResponse(200, session('restored')));
    const store = new AuthStore();
    store.start();
    expect(store.getSnapshot().status).toBe('loading');
    await expect(store.refresh()).resolves.toBe(true);
    expect(calls).toHaveLength(1);
    expect(routeOf(calls[0], API_URL)).toBe('POST /api/auth/refresh');
    expect(calls[0].init.credentials).toBe('include');
    expect(store.getSnapshot()).toEqual({ status: 'authenticated', user: account(), notice: null });
    expect(store.token()).toBe('restored');
  });

  it('starts anonymous without a notice when the stored session is gone', async () => {
    const storage = installWindow({ [HINT_KEY]: '1' });
    stubFetch(() => jsonResponse(401, errorBody('UNAUTHORIZED')));
    const store = new AuthStore();
    const listener = vi.fn();
    store.onSignOut(listener);
    store.start();
    await expect(store.refresh()).resolves.toBe(false);
    expect(store.getSnapshot()).toEqual({ status: 'anonymous', user: null, notice: null });
    expect(storage.getItem(HINT_KEY)).toBeNull();
    expect(listener).not.toHaveBeenCalled();
  });

  it('keeps the hint when the first refresh cannot reach the server', async () => {
    const storage = installWindow({ [HINT_KEY]: '1' });
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('fetch failed');
    });
    const store = new AuthStore();
    store.start();
    await expect(store.refresh()).resolves.toBe(false);
    expect(store.getSnapshot().status).toBe('anonymous');
    expect(storage.getItem(HINT_KEY)).toBe('1');
  });
});

describe('AuthStore refresh', () => {
  it('shares one request between concurrent callers', async () => {
    installWindow();
    const calls = stubFetch(() => jsonResponse(200, session('fresh')));
    const store = new AuthStore();
    const first = store.refresh();
    const second = store.refresh();
    expect(second).toBe(first);
    await expect(Promise.all([first, second])).resolves.toEqual([true, true]);
    expect(calls).toHaveLength(1);
    await store.refresh();
    expect(calls).toHaveLength(2);
  });

  it('serialises refreshes across tabs with Web Locks', async () => {
    installWindow();
    stubFetch(() => jsonResponse(200, session()));
    const request = vi.fn((_name: string, run: () => Promise<boolean>) => run());
    vi.stubGlobal('navigator', { locks: { request } });
    await expect(new AuthStore().refresh()).resolves.toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][0]).toBe('tripsplit.refresh');
  });

  it('refreshes a minute before the access token expires', async () => {
    installWindow();
    const calls = stubFetch(() => jsonResponse(200, session('next')));
    const store = new AuthStore();
    store.signIn(session('first'));
    await vi.advanceTimersByTimeAsync(13 * MINUTE_MS);
    expect(calls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(MINUTE_MS);
    expect(calls).toHaveLength(1);
    expect(store.token()).toBe('next');
  });

  it('signs out with an expired notice when the refresh is refused', async () => {
    const storage = installWindow();
    stubFetch(() => jsonResponse(401, errorBody('UNAUTHORIZED')));
    const store = new AuthStore();
    const listener = vi.fn();
    store.onSignOut(listener);
    store.signIn(session());
    await expect(store.refresh()).resolves.toBe(false);
    expect(store.getSnapshot()).toEqual({ status: 'anonymous', user: null, notice: 'EXPIRED' });
    expect(store.token()).toBeNull();
    expect(storage.getItem(HINT_KEY)).toBeNull();
    expect(listener).toHaveBeenCalledWith('EXPIRED');
  });

  it('explains a revoked refresh token', async () => {
    installWindow();
    stubFetch(() => jsonResponse(401, errorBody('SESSION_REVOKED')));
    const store = new AuthStore();
    store.signIn(session());
    await store.refresh();
    expect(store.getSnapshot().notice).toBe('SIGNED_IN_ELSEWHERE');
  });

  it('keeps the session through a transient failure and retries soon', async () => {
    const storage = installWindow();
    const responses = [jsonResponse(503, null), jsonResponse(200, session('after-retry'))];
    const calls = stubFetch(() => responses.shift() ?? jsonResponse(500, null));
    const store = new AuthStore();
    store.signIn(session('before'));
    await expect(store.refresh()).resolves.toBe(false);
    expect(store.getSnapshot().status).toBe('authenticated');
    expect(store.token()).toBe('before');
    expect(storage.getItem(HINT_KEY)).toBe('1');
    await vi.advanceTimersByTimeAsync(15_000);
    expect(calls).toHaveLength(2);
    expect(store.token()).toBe('after-retry');
  });
});

describe('AuthStore sign in and out', () => {
  it('signs in, drops the legacy guest session and tells other tabs', () => {
    const storage = installWindow({ [LEGACY_SESSION_KEY]: JSON.stringify({ token: 'guest' }) });
    const store = new AuthStore();
    store.start();
    const listener = vi.fn();
    store.subscribe(listener);
    const next = session('signed-in');
    store.signIn(next);
    expect(store.getSnapshot()).toEqual({ status: 'authenticated', user: next.user, notice: null });
    expect(store.token()).toBe('signed-in');
    expect(store.tokenExpiresAt()).toBe(Date.parse(next.expiresAt));
    expect(storage.getItem(HINT_KEY)).toBe('1');
    expect(storage.getItem(LEGACY_SESSION_KEY)).toBeNull();
    expect(channel().sent).toEqual([{ type: 'signed-in' }]);
    expect(listener).toHaveBeenCalled();
  });

  it('signs out on the server, locally and in other tabs', async () => {
    const storage = installWindow();
    const calls = stubFetch(() => new Response(null, { status: 204 }));
    const store = new AuthStore();
    store.start();
    const listener = vi.fn();
    store.onSignOut(listener);
    store.signIn(session('bye'));
    await store.signOut();
    expect(routeOf(calls[0], API_URL)).toBe('POST /api/auth/logout');
    expect(headersOf(calls[0]).Authorization).toBe('Bearer bye');
    expect(store.getSnapshot()).toEqual({ status: 'anonymous', user: null, notice: null });
    expect(storage.getItem(HINT_KEY)).toBeNull();
    expect(listener).toHaveBeenCalledWith(null);
    expect(channel().sent.at(-1)).toEqual({ type: 'signed-out', notice: null });
  });

  it('still signs out locally when the server cannot be reached', async () => {
    installWindow();
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('fetch failed');
    });
    const store = new AuthStore();
    store.signIn(session());
    await store.signOut();
    expect(store.getSnapshot().status).toBe('anonymous');
  });

  it('maps rejected requests to notices once', () => {
    installWindow();
    const store = new AuthStore();
    store.start();
    const listener = vi.fn();
    store.onSignOut(listener);
    store.signIn(session());
    store.rejected('SESSION_REVOKED');
    expect(store.getSnapshot()).toEqual({ status: 'anonymous', user: null, notice: 'SIGNED_IN_ELSEWHERE' });
    expect(channel().sent.at(-1)).toEqual({ type: 'signed-out', notice: 'SIGNED_IN_ELSEWHERE' });
    store.rejected('TOKEN_EXPIRED');
    expect(listener).toHaveBeenCalledTimes(1);
    store.signIn(session());
    store.rejected('TOKEN_EXPIRED');
    expect(store.getSnapshot().notice).toBe('EXPIRED');
  });

  it('logs out instantly when the server revokes the session', () => {
    installWindow();
    const store = new AuthStore();
    const listener = vi.fn();
    store.onSignOut(listener);
    store.revoke('PASSWORD_CHANGED');
    expect(listener).not.toHaveBeenCalled();
    store.signIn(session());
    store.revoke('PASSWORD_CHANGED');
    expect(store.getSnapshot()).toEqual({ status: 'anonymous', user: null, notice: 'PASSWORD_CHANGED' });
    expect(listener).toHaveBeenCalledWith('PASSWORD_CHANGED');
    store.signIn(session());
    store.revoke('SIGNED_OUT');
    expect(store.getSnapshot().notice).toBeNull();
  });

  it('dismisses notices and updates the signed in user only', () => {
    installWindow();
    const store = new AuthStore();
    store.dismissNotice();
    store.signIn(session());
    store.updateUser(account({ id: 'someone-else', name: 'Other' }));
    expect(store.getSnapshot().user?.name).toBe('Riya');
    store.updateUser(account({ upiId: 'riya@okaxis' }));
    expect(store.getSnapshot().user?.upiId).toBe('riya@okaxis');
    store.rejected('SESSION_REVOKED');
    store.dismissNotice();
    expect(store.getSnapshot().notice).toBeNull();
  });

  it('stops notifying listeners after they unsubscribe', () => {
    installWindow();
    const store = new AuthStore();
    const listener = vi.fn();
    const signedOut = vi.fn();
    store.subscribe(listener)();
    store.onSignOut(signedOut)();
    store.signIn(session());
    store.revoke('SIGNED_IN_ELSEWHERE');
    expect(listener).not.toHaveBeenCalled();
    expect(signedOut).not.toHaveBeenCalled();
  });
});

describe('AuthStore across tabs', () => {
  it('follows sign in and sign out from other tabs and ignores noise', async () => {
    installWindow();
    const calls = stubFetch(() => jsonResponse(200, session('from-other-tab')));
    const store = new AuthStore();
    store.start();
    channel().deliver({ type: 'signed-in' });
    await store.refresh();
    expect(calls).toHaveLength(1);
    expect(store.token()).toBe('from-other-tab');
    channel().deliver('garbage');
    channel().deliver({ type: 'unknown' });
    expect(store.getSnapshot().status).toBe('authenticated');
    channel().deliver({ type: 'signed-out', notice: 'PASSWORD_CHANGED' });
    expect(store.getSnapshot()).toEqual({ status: 'anonymous', user: null, notice: 'PASSWORD_CHANGED' });
  });
});

describe('legacy guest token', () => {
  it('reads the token left by the guest version of the app', () => {
    installWindow({ [LEGACY_SESSION_KEY]: JSON.stringify({ token: 'guest-token', user: { id: 'g1', name: 'Riya', upiId: null } }) });
    expect(new AuthStore().legacyGuestToken()).toBe('guest-token');
  });

  it.each([
    ['nothing stored', null],
    ['malformed JSON', '{"token":'],
    ['a bare string', '"guest-token"'],
    ['an empty token', JSON.stringify({ token: '' })],
    ['a numeric token', JSON.stringify({ token: 42 })],
    ['null', 'null'],
  ])('ignores %s', (_label, raw) => {
    installWindow(raw === null ? {} : { [LEGACY_SESSION_KEY]: raw });
    expect(new AuthStore().legacyGuestToken()).toBeNull();
  });

  it('survives storage that throws', () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => {
          throw new Error('SecurityError');
        },
      },
    });
    expect(new AuthStore().legacyGuestToken()).toBeNull();
  });
});

describe('noticeFor', () => {
  it('maps revoke reasons to notices', () => {
    expect(noticeFor('SIGNED_IN_ELSEWHERE')).toBe('SIGNED_IN_ELSEWHERE');
    expect(noticeFor('PASSWORD_CHANGED')).toBe('PASSWORD_CHANGED');
    expect(noticeFor('SIGNED_OUT')).toBeNull();
  });
});
