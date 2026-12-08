import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DemoPersona, DemoStartDto } from '@tripsplit/shared';

const SESSION_KEY = 'tripsplit.session';
const DEMO_KEY = 'tripsplit.demo';

type StorageListener = (event: { key: string | null }) => void;

class MemoryStorage {
  readonly items = new Map<string, string>();
  failWrites = false;

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error('QuotaExceededError');
    this.items.set(key, String(value));
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }
}

interface FakeWindow {
  storage: MemoryStorage;
  listeners: Set<StorageListener>;
  dispatch: (key: string | null) => void;
}

function installWindow(entries: Record<string, unknown> = {}): FakeWindow {
  const storage = new MemoryStorage();
  for (const [key, value] of Object.entries(entries)) {
    storage.items.set(key, typeof value === 'string' ? value : JSON.stringify(value));
  }
  const listeners = new Set<StorageListener>();
  vi.stubGlobal('window', {
    localStorage: storage,
    addEventListener: (type: string, listener: StorageListener) => {
      if (type === 'storage') listeners.add(listener);
    },
    removeEventListener: (type: string, listener: StorageListener) => {
      if (type === 'storage') listeners.delete(listener);
    },
  });
  return {
    storage,
    listeners,
    dispatch: (key) => {
      for (const listener of listeners) listener({ key });
    },
  };
}

async function loadSession() {
  vi.resetModules();
  return import('@/lib/session');
}

const riya = { token: 'riya-token', user: { id: 'u-riya', name: 'Riya', upiId: 'riya@okaxis' } };

function persona(name: string, role: DemoPersona['role'] = 'MEMBER'): DemoPersona {
  const id = name.toLowerCase();
  return { userId: `user-${id}`, memberId: `member-${id}`, name, color: '#4338CA', role, token: `token-${id}` };
}

const demoStart: DemoStartDto = { tripId: 'demo-trip', personas: [persona('Aman', 'ADMIN'), persona('Neha')] };

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('session parsing', () => {
  it('reports a not ready empty state on the server', async () => {
    const { sessionStore } = await loadSession();
    expect(sessionStore.getSnapshot()).toEqual({ ready: false, session: null, demo: null });
    expect(sessionStore.getServerSnapshot()).toEqual({ ready: false, session: null, demo: null });
    expect(sessionStore.token()).toBeNull();
  });

  it('loads a valid stored session', async () => {
    installWindow({ [SESSION_KEY]: riya });
    const { sessionStore } = await loadSession();
    expect(sessionStore.getSnapshot()).toEqual({ ready: true, session: riya, demo: null });
    expect(sessionStore.token()).toBe('riya-token');
  });

  it('accepts a user without a UPI ID', async () => {
    const session = { token: 't', user: { id: 'u', name: 'Karan', upiId: null } };
    installWindow({ [SESSION_KEY]: session });
    const { sessionStore } = await loadSession();
    expect(sessionStore.getSnapshot().session).toEqual(session);
  });

  it.each([
    ['malformed JSON', '{"token":'],
    ['a JSON string', '"riya-token"'],
    ['null', 'null'],
    ['a numeric token', JSON.stringify({ token: 42, user: riya.user })],
    ['a missing user', JSON.stringify({ token: 't' })],
    ['a user without a name', JSON.stringify({ token: 't', user: { id: 'u', upiId: null } })],
    ['a user with a missing upiId', JSON.stringify({ token: 't', user: { id: 'u', name: 'Riya' } })],
    ['a user with a numeric upiId', JSON.stringify({ token: 't', user: { id: 'u', name: 'Riya', upiId: 5 } })],
  ])('rejects %s', async (_label, raw) => {
    installWindow({ [SESSION_KEY]: raw });
    const { sessionStore } = await loadSession();
    expect(sessionStore.getSnapshot()).toEqual({ ready: true, session: null, demo: null });
    expect(sessionStore.token()).toBeNull();
  });

  it('loads a valid demo state', async () => {
    const demo = { tripId: 'demo-trip', personas: demoStart.personas, activeMemberId: 'member-aman', previous: riya };
    installWindow({ [DEMO_KEY]: demo });
    const { sessionStore } = await loadSession();
    expect(sessionStore.getSnapshot().demo).toEqual(demo);
  });

  it.each([
    ['an unknown persona role', { tripId: 'd', activeMemberId: 'm', personas: [{ ...persona('Aman'), role: 'OWNER' }], previous: null }],
    [
      'a persona without a token',
      { tripId: 'd', activeMemberId: 'm', personas: [{ ...persona('Aman'), token: undefined }], previous: null },
    ],
    ['personas that are not a list', { tripId: 'd', activeMemberId: 'm', personas: {}, previous: null }],
    ['an invalid previous session', { tripId: 'd', activeMemberId: 'm', personas: [], previous: { token: 1 } }],
    ['a missing previous field', { tripId: 'd', activeMemberId: 'm', personas: [] }],
  ])('rejects demo state with %s', async (_label, demo) => {
    installWindow({ [DEMO_KEY]: demo, [SESSION_KEY]: riya });
    const { sessionStore } = await loadSession();
    expect(sessionStore.getSnapshot().demo).toBeNull();
    expect(sessionStore.getSnapshot().session).toEqual(riya);
  });

  it('survives storage that throws on read', async () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => {
          throw new Error('SecurityError');
        },
      },
    });
    const { sessionStore } = await loadSession();
    expect(sessionStore.getSnapshot()).toEqual({ ready: true, session: null, demo: null });
  });
});

describe('session updates', () => {
  it('persists a new session and notifies subscribers', async () => {
    const fake = installWindow();
    const { sessionStore } = await loadSession();
    const listener = vi.fn();
    const unsubscribe = sessionStore.subscribe(listener);
    sessionStore.setSession(riya);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fake.storage.getItem(SESSION_KEY) ?? 'null')).toEqual(riya);
    expect(sessionStore.getSnapshot().session).toEqual(riya);
    unsubscribe();
    expect(fake.listeners.size).toBe(0);
    sessionStore.setSession(null);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(fake.storage.getItem(SESSION_KEY)).toBeNull();
    expect(sessionStore.token()).toBeNull();
  });

  it('keeps the in memory session when storage writes fail', async () => {
    const fake = installWindow();
    fake.storage.failWrites = true;
    const { sessionStore } = await loadSession();
    expect(() => sessionStore.setSession(riya)).not.toThrow();
    expect(sessionStore.token()).toBe('riya-token');
  });

  it('updates the stored user only when signed in', async () => {
    const fake = installWindow();
    const { sessionStore } = await loadSession();
    sessionStore.updateUser({ id: 'u', name: 'Nobody', upiId: null });
    expect(sessionStore.getSnapshot().session).toBeNull();
    sessionStore.setSession(riya);
    sessionStore.updateUser({ ...riya.user, upiId: 'riya@ybl' });
    expect(sessionStore.getSnapshot().session).toEqual({ token: 'riya-token', user: { ...riya.user, upiId: 'riya@ybl' } });
    expect(JSON.parse(fake.storage.getItem(SESSION_KEY) ?? 'null').user.upiId).toBe('riya@ybl');
  });

  it('reloads when another tab changes the session key', async () => {
    const fake = installWindow({ [SESSION_KEY]: riya });
    const { sessionStore } = await loadSession();
    const listener = vi.fn();
    sessionStore.subscribe(listener);
    expect(sessionStore.token()).toBe('riya-token');
    fake.storage.removeItem(SESSION_KEY);
    fake.dispatch('unrelated.key');
    expect(listener).not.toHaveBeenCalled();
    expect(sessionStore.token()).toBe('riya-token');
    fake.dispatch(SESSION_KEY);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(sessionStore.token()).toBeNull();
  });
});

describe('demo mode', () => {
  it('switches into the first persona and remembers the previous session', async () => {
    const fake = installWindow({ [SESSION_KEY]: riya });
    const { sessionStore } = await loadSession();
    sessionStore.startDemo(demoStart);
    const state = sessionStore.getSnapshot();
    expect(state.demo).toEqual({ tripId: 'demo-trip', personas: demoStart.personas, activeMemberId: 'member-aman', previous: riya });
    expect(state.session).toEqual({ token: 'token-aman', user: { id: 'user-aman', name: 'Aman', upiId: 'aman@demo' } });
    expect(JSON.parse(fake.storage.getItem(DEMO_KEY) ?? 'null').previous).toEqual(riya);
  });

  it('switches personas and ignores unknown member ids', async () => {
    installWindow({ [SESSION_KEY]: riya });
    const { sessionStore } = await loadSession();
    sessionStore.startDemo(demoStart);
    sessionStore.switchPersona('member-neha');
    expect(sessionStore.getSnapshot().demo?.activeMemberId).toBe('member-neha');
    expect(sessionStore.token()).toBe('token-neha');
    sessionStore.switchPersona('member-ghost');
    expect(sessionStore.getSnapshot().demo?.activeMemberId).toBe('member-neha');
    expect(sessionStore.token()).toBe('token-neha');
  });

  it('keeps the original session when a demo is restarted', async () => {
    installWindow({ [SESSION_KEY]: riya });
    const { sessionStore } = await loadSession();
    sessionStore.startDemo(demoStart);
    sessionStore.startDemo({ ...demoStart, tripId: 'demo-trip-2' });
    expect(sessionStore.getSnapshot().demo?.previous).toEqual(riya);
    expect(sessionStore.getSnapshot().demo?.tripId).toBe('demo-trip-2');
  });

  it('restores the previous session on exit', async () => {
    const fake = installWindow({ [SESSION_KEY]: riya });
    const { sessionStore } = await loadSession();
    sessionStore.startDemo(demoStart);
    sessionStore.exitDemo();
    expect(sessionStore.getSnapshot()).toEqual({ ready: true, session: riya, demo: null });
    expect(fake.storage.getItem(DEMO_KEY)).toBeNull();
    expect(JSON.parse(fake.storage.getItem(SESSION_KEY) ?? 'null')).toEqual(riya);
  });

  it('signs out on exit when there was no previous session', async () => {
    const fake = installWindow();
    const { sessionStore } = await loadSession();
    sessionStore.startDemo(demoStart);
    sessionStore.exitDemo();
    expect(sessionStore.getSnapshot().session).toBeNull();
    expect(fake.storage.getItem(SESSION_KEY)).toBeNull();
  });
});

describe('ensureSession', () => {
  it('reuses an existing session without calling the API', async () => {
    installWindow({ [SESSION_KEY]: riya });
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const { ensureSession } = await loadSession();
    await expect(ensureSession('Someone Else')).resolves.toEqual(riya);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('creates a guest session, stores it and sends the token on later calls', async () => {
    const fake = installWindow();
    const auth = { token: 'new-token', user: { id: 'u-new', name: 'Karan', upiId: null } };
    const bodies: Array<{ url: string; init: RequestInit }> = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      bodies.push({ url, init });
      return new Response(JSON.stringify(bodies.length === 1 ? auth : []), { status: 200 });
    });
    const { api, ensureSession, sessionStore } = await loadSession();
    await expect(ensureSession('Karan')).resolves.toEqual(auth);
    expect(bodies[0].init.body).toBe(JSON.stringify({ name: 'Karan' }));
    expect(sessionStore.token()).toBe('new-token');
    expect(JSON.parse(fake.storage.getItem(SESSION_KEY) ?? 'null')).toEqual(auth);
    await api.trips();
    expect(bodies[1].init.headers).toMatchObject({ Authorization: 'Bearer new-token' });
  });
});
