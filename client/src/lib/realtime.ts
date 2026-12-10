'use client';

import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@tripsplit/shared';
import { authStore } from './auth';
import { API_URL } from './config';
import { demoStore } from './session';

export type TripSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface SocketAuth {
  token: () => string | null;
  refresh: () => Promise<boolean>;
  revoked: () => void;
  account: boolean;
}

export type SocketFactory = (auth: SocketAuth) => TripSocket;

export const TOKEN_EXPIRED_ERROR = 'token_expired';
export const SESSION_REVOKED_ERROR = 'session_revoked';
const UNAUTHORIZED_ERROR = 'unauthorized';
const REFRESHABLE_ERRORS: ReadonlySet<string> = new Set([TOKEN_EXPIRED_ERROR, UNAUTHORIZED_ERROR]);
const MAX_REFRESH_ATTEMPTS = 2;
const RELEASE_GRACE_MS = 2_000;
const RECONNECT_DELAY_MAX_MS = 8_000;

interface Entry {
  socket: TripSocket;
  users: number;
  account: boolean;
  timer: ReturnType<typeof setTimeout> | null;
}

const accountAuth: SocketAuth = {
  token: () => authStore.token(),
  refresh: () => authStore.refresh(),
  revoked: () => authStore.rejected('SESSION_REVOKED'),
  account: true,
};

export function socketAuthFor(viewerId: string): SocketAuth {
  const persona = demoStore.persona();
  if (persona && persona.userId === viewerId) {
    const token = persona.token;
    return { token: () => token, refresh: () => Promise.resolve(false), revoked: () => undefined, account: false };
  }
  return accountAuth;
}

function openSocket(auth: SocketAuth): TripSocket {
  return io(API_URL, {
    auth: (send) => send({ token: auth.token() }),
    transports: ['websocket', 'polling'],
    reconnectionDelayMax: RECONNECT_DELAY_MAX_MS,
    forceNew: true,
  });
}

export class RealtimeClient {
  private readonly entries = new Map<string, Entry>();

  constructor(
    private readonly authFor: (id: string) => SocketAuth = socketAuthFor,
    private readonly open: SocketFactory = openSocket,
  ) {}

  acquire(id: string): TripSocket {
    const existing = this.entries.get(id);
    if (existing) {
      existing.users += 1;
      if (existing.timer) clearTimeout(existing.timer);
      existing.timer = null;
      return existing.socket;
    }
    const auth = this.authFor(id);
    const socket = this.open(auth);
    const entry: Entry = { socket, users: 1, account: auth.account, timer: null };
    let attempts = 0;
    socket.on('connect', () => {
      attempts = 0;
    });
    socket.on('connect_error', (error) => {
      if (socket.active) return;
      if (error.message === SESSION_REVOKED_ERROR) {
        auth.revoked();
        return;
      }
      if (!REFRESHABLE_ERRORS.has(error.message) || attempts >= MAX_REFRESH_ATTEMPTS) return;
      attempts += 1;
      void auth.refresh().then((ok) => {
        if (ok && this.entries.get(id) === entry) socket.connect();
      });
    });
    this.entries.set(id, entry);
    return socket;
  }

  release(id: string): void {
    const entry = this.entries.get(id);
    if (!entry) return;
    entry.users = Math.max(0, entry.users - 1);
    if (entry.users > 0 || entry.timer) return;
    entry.timer = setTimeout(() => {
      if (this.entries.get(id) === entry && entry.users === 0) this.drop(id);
    }, RELEASE_GRACE_MS);
  }

  has(id: string): boolean {
    return this.entries.has(id);
  }

  dropAccount(): void {
    for (const [id, entry] of [...this.entries]) if (entry.account) this.drop(id);
  }

  disconnectAll(): void {
    for (const id of [...this.entries.keys()]) this.drop(id);
  }

  private drop(id: string): void {
    const entry = this.entries.get(id);
    if (!entry) return;
    if (entry.timer) clearTimeout(entry.timer);
    this.entries.delete(id);
    entry.socket.disconnect();
  }
}

export const realtime = new RealtimeClient();
