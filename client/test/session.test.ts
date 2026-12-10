import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DemoPersona, DemoStartDto } from '@tripsplit/shared';
import { headersOf, jsonResponse, stubFetch } from './http';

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
  const session = await import('@/lib/session');
  const auth = await import('@/lib/auth');
  return { ...session, authStore: auth.authStore };
}

function persona(name: string, role: DemoPersona['role'] = 'MEMBER'): DemoPersona {
  const id = name.toLowerCase();
  return { userId: `user-${id}`, memberId: `member-${id}`, name, color: '#4338CA', role, token: `token-${id}` };
}

const demoStart: DemoStartDto = { tripId: 'demo-trip', personas: [persona('Aman', 'ADMIN'), persona('Neha')] };
const storedDemo = { tripId: 'demo-trip', personas: demoStart.personas, activeMemberId: 'member-aman' };

const riyaSession = {
  accessToken: 'riya-access',
  expiresAt: '2026-12-10T10:15:00.000Z',
  mergedTrips: 0,
  user: {
    id: 'u-riya',
    name: 'Riya',
    upiId: 'riya@okaxis',
    username: 'riya',
    email: 'riya@example.com',
    hasPassword: true,
    googleLinked: false,
    createdAt: '2026-12-01T00:00:00.000Z',
  },
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(new Date('2026-12-10T10:00:00.000Z'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('demo store parsing', () => {
  it('reports a not loaded empty state on the server', async () => {
    const { demoStore, currentToken } = await loadSession();
    expect(demoStore.getSnapshot()).toEqual({ loaded: false, demo: null });
    expect(demoStore.getServerSnapshot()).toEqual({ loaded: false, demo: null });
    expect(demoStore.token()).toBeNull();
    expect(currentToken()).toBeNull();
  });

  it('loads a valid stored demo', async () => {
    installWindow({ [DEMO_KEY]: storedDemo });
    const { demoStore } = await loadSession();
    expect(demoStore.getSnapshot()).toEqual({ loaded: true, demo: storedDemo });
    expect(demoStore.persona()?.name).toBe('Aman');
    expect(demoStore.token()).toBe('token-aman');
  });

  it.each([
    ['malformed JSON', '{"tripId":'],
    ['null', 'null'],
    ['an unknown persona role', { ...storedDemo, personas: [{ ...persona('Aman'), role: 'OWNER' }] }],
    ['a persona without a token', { ...storedDemo, personas: [{ ...persona('Aman'), token: undefined }] }],
    ['personas that are not a list', { ...storedDemo, personas: {} }],
    ['no personas', { ...storedDemo, personas: [] }],
    ['a missing active member', { tripId: 'demo-trip', personas: demoStart.personas }],
  ])('rejects %s', async (_label, raw) => {
    installWindow({ [DEMO_KEY]: raw });
    const { demoStore } = await loadSession();
    expect(demoStore.getSnapshot()).toEqual({ loaded: true, demo: null });
    expect(demoStore.token()).toBeNull();
  });

  it('survives storage that throws on read', async () => {
    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => {
          throw new Error('SecurityError');
        },
      },
    });
    const { demoStore } = await loadSession();
    expect(demoStore.getSnapshot()).toEqual({ loaded: true, demo: null });
  });
});

describe('demo store updates', () => {
  it('starts as the first persona, persists and notifies', async () => {
    const fake = installWindow();
    const { demoStore } = await loadSession();
    const listener = vi.fn();
    const unsubscribe = demoStore.subscribe(listener);
    demoStore.start(demoStart);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(demoStore.getSnapshot().demo).toEqual(storedDemo);
    expect(JSON.parse(fake.storage.getItem(DEMO_KEY) ?? 'null')).toEqual(storedDemo);
    unsubscribe();
    expect(fake.listeners.size).toBe(0);
    demoStore.exit();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('switches personas and ignores unknown member ids', async () => {
    installWindow();
    const { demoStore } = await loadSession();
    demoStore.switchPersona('member-neha');
    expect(demoStore.getSnapshot().demo).toBeNull();
    demoStore.start(demoStart);
    demoStore.switchPersona('member-neha');
    expect(demoStore.token()).toBe('token-neha');
    demoStore.switchPersona('member-ghost');
    expect(demoStore.getSnapshot().demo?.activeMemberId).toBe('member-neha');
  });

  it('clears the demo on exit', async () => {
    const fake = installWindow({ [DEMO_KEY]: storedDemo });
    const { demoStore } = await loadSession();
    demoStore.exit();
    expect(demoStore.getSnapshot()).toEqual({ loaded: true, demo: null });
    expect(fake.storage.getItem(DEMO_KEY)).toBeNull();
  });

  it('keeps the in memory demo when storage writes fail', async () => {
    const fake = installWindow();
    fake.storage.failWrites = true;
    const { demoStore } = await loadSession();
    expect(() => demoStore.start(demoStart)).not.toThrow();
    expect(demoStore.token()).toBe('token-aman');
  });

  it('reloads when another tab changes the demo key', async () => {
    const fake = installWindow({ [DEMO_KEY]: storedDemo });
    const { demoStore } = await loadSession();
    const listener = vi.fn();
    demoStore.subscribe(listener);
    expect(demoStore.token()).toBe('token-aman');
    fake.storage.removeItem(DEMO_KEY);
    fake.dispatch('unrelated.key');
    expect(listener).not.toHaveBeenCalled();
    fake.dispatch(DEMO_KEY);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(demoStore.token()).toBeNull();
  });

  it('builds a viewer user for a persona', async () => {
    const { personaUser } = await loadSession();
    expect(personaUser(persona('Neha'))).toEqual({ id: 'user-neha', name: 'Neha', upiId: 'neha@demo' });
  });
});

describe('current token and the shared api client', () => {
  it('prefers the demo persona over the account', async () => {
    installWindow();
    const { authStore, demoStore, currentToken } = await loadSession();
    authStore.signIn(riyaSession);
    expect(currentToken()).toBe('riya-access');
    demoStore.start(demoStart);
    expect(currentToken()).toBe('token-aman');
    demoStore.exit();
    expect(currentToken()).toBe('riya-access');
  });

  it('refreshes the account token when it expires', async () => {
    installWindow();
    const calls = stubFetch((call) => {
      if (call.url.endsWith('/auth/refresh')) return jsonResponse(200, { ...riyaSession, accessToken: 'riya-access-2' });
      if (headersOf(call).Authorization === 'Bearer riya-access')
        return jsonResponse(401, { error: { code: 'TOKEN_EXPIRED', message: 'Expired' } });
      return jsonResponse(200, []);
    });
    const { api, authStore } = await loadSession();
    authStore.signIn(riyaSession);
    await expect(api.trips()).resolves.toEqual([]);
    expect(calls.map((call) => call.url.split('/api')[1])).toEqual(['/trips', '/auth/refresh', '/trips']);
    expect(authStore.token()).toBe('riya-access-2');
  });

  it('never refreshes or signs out the account for demo persona errors', async () => {
    installWindow();
    const calls = stubFetch(() => jsonResponse(401, { error: { code: 'TOKEN_EXPIRED', message: 'Expired' } }));
    const { api, authStore, demoStore } = await loadSession();
    authStore.signIn(riyaSession);
    demoStore.start(demoStart);
    await expect(api.trips()).rejects.toMatchObject({ code: 'TOKEN_EXPIRED' });
    expect(calls).toHaveLength(1);
    expect(authStore.getSnapshot().status).toBe('authenticated');
  });

  it('signs the account out when the session was revoked', async () => {
    installWindow();
    stubFetch(() => jsonResponse(401, { error: { code: 'SESSION_REVOKED', message: 'Signed in elsewhere' } }));
    const { api, authStore } = await loadSession();
    authStore.signIn(riyaSession);
    await expect(api.me()).rejects.toMatchObject({ code: 'SESSION_REVOKED' });
    expect(authStore.getSnapshot()).toEqual({ status: 'anonymous', user: null, notice: 'SIGNED_IN_ELSEWHERE' });
  });
});
