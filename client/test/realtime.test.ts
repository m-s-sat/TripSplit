import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { RealtimeClient, SESSION_REVOKED_ERROR, TOKEN_EXPIRED_ERROR, type SocketAuth, type TripSocket } from '@/lib/realtime';

type Handler = (error: Error) => void;

class FakeSocket {
  active = false;
  connected = false;
  connects = 0;
  disconnects = 0;
  readonly handlers = new Map<string, Handler[]>();

  constructor(readonly auth: SocketAuth) {}

  on(event: string, handler: Handler): this {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
    return this;
  }

  connect(): this {
    this.connects += 1;
    return this;
  }

  disconnect(): this {
    this.disconnects += 1;
    return this;
  }

  emit(event: string, error: Error = new Error(event)): void {
    for (const handler of this.handlers.get(event) ?? []) handler(error);
  }
}

function asSocket(socket: FakeSocket): TripSocket {
  return socket as unknown as TripSocket;
}

interface Harness {
  client: RealtimeClient;
  sockets: FakeSocket[];
  refresh: Mock<() => Promise<boolean>>;
  revoked: Mock<() => void>;
}

function harness(refreshResult = true, account = true): Harness {
  const sockets: FakeSocket[] = [];
  const refresh = vi.fn<() => Promise<boolean>>(async () => refreshResult);
  const revoked = vi.fn<() => void>();
  const auth = (isAccount: boolean): SocketAuth => ({ token: () => 'token', refresh, revoked, account: isAccount });
  const client = new RealtimeClient(
    (id) => auth(account && !id.startsWith('persona')),
    (socketAuth) => {
      const socket = new FakeSocket(socketAuth);
      sockets.push(socket);
      return asSocket(socket);
    },
  );
  return { client, sockets, refresh, revoked };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('RealtimeClient sharing', () => {
  it('shares one socket per id and closes it after the last release', async () => {
    const { client, sockets } = harness();
    const first = client.acquire('user-1');
    const second = client.acquire('user-1');
    expect(second).toBe(first);
    expect(sockets).toHaveLength(1);
    client.release('user-1');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(sockets[0].disconnects).toBe(0);
    client.release('user-1');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(sockets[0].disconnects).toBe(1);
    expect(client.has('user-1')).toBe(false);
  });

  it('keeps the socket when it is picked up again during the grace period', async () => {
    const { client, sockets } = harness();
    client.acquire('user-1');
    client.release('user-1');
    await vi.advanceTimersByTimeAsync(500);
    client.acquire('user-1');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(sockets).toHaveLength(1);
    expect(sockets[0].disconnects).toBe(0);
  });

  it('opens separate sockets for different viewers and drops only account sockets', () => {
    const { client, sockets } = harness();
    client.acquire('user-1');
    client.acquire('persona-aman');
    expect(sockets).toHaveLength(2);
    client.dropAccount();
    expect(sockets[0].disconnects).toBe(1);
    expect(sockets[1].disconnects).toBe(0);
    expect(client.has('persona-aman')).toBe(true);
    client.disconnectAll();
    expect(sockets[1].disconnects).toBe(1);
    client.release('user-1');
  });
});

describe('RealtimeClient connection errors', () => {
  it('refreshes an expired token and reconnects', async () => {
    const { client, sockets, refresh } = harness();
    client.acquire('user-1');
    sockets[0].emit('connect_error', new Error(TOKEN_EXPIRED_ERROR));
    await vi.advanceTimersByTimeAsync(0);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(sockets[0].connects).toBe(1);
  });

  it('gives up after repeated refreshes until a connection succeeds', async () => {
    const { client, sockets, refresh } = harness();
    client.acquire('user-1');
    for (let attempt = 0; attempt < 4; attempt += 1) sockets[0].emit('connect_error', new Error(TOKEN_EXPIRED_ERROR));
    await vi.advanceTimersByTimeAsync(0);
    expect(refresh).toHaveBeenCalledTimes(2);
    sockets[0].emit('connect');
    sockets[0].emit('connect_error', new Error(TOKEN_EXPIRED_ERROR));
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it('does not reconnect when the refresh fails', async () => {
    const { client, sockets } = harness(false);
    client.acquire('user-1');
    sockets[0].emit('connect_error', new Error(TOKEN_EXPIRED_ERROR));
    await vi.advanceTimersByTimeAsync(0);
    expect(sockets[0].connects).toBe(0);
  });

  it('signs out when the server says the session was revoked', () => {
    const { client, sockets, revoked, refresh } = harness();
    client.acquire('user-1');
    sockets[0].emit('connect_error', new Error(SESSION_REVOKED_ERROR));
    expect(revoked).toHaveBeenCalledTimes(1);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('lets socket.io retry temporary failures on its own', () => {
    const { client, sockets, refresh, revoked } = harness();
    client.acquire('user-1');
    sockets[0].active = true;
    sockets[0].emit('connect_error', new Error(TOKEN_EXPIRED_ERROR));
    sockets[0].emit('connect_error', new Error('xhr poll error'));
    expect(refresh).not.toHaveBeenCalled();
    expect(revoked).not.toHaveBeenCalled();
  });

  it('ignores a refresh that finishes after the socket was dropped', async () => {
    const { client, sockets } = harness();
    client.acquire('user-1');
    sockets[0].emit('connect_error', new Error(TOKEN_EXPIRED_ERROR));
    client.disconnectAll();
    await vi.advanceTimersByTimeAsync(0);
    expect(sockets[0].connects).toBe(0);
  });
});
