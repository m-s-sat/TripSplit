'use client';

import type { AccountDto, ApiErrorCode, SessionDto, SessionRevokeReason } from '@tripsplit/shared';
import { ApiClient, ApiError } from './api';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';
export type AuthNotice = Exclude<SessionRevokeReason, 'SIGNED_OUT'> | 'EXPIRED';

export interface AuthState {
  status: AuthStatus;
  user: AccountDto | null;
  notice: AuthNotice | null;
}

type ChannelMessage = { type: 'signed-in' } | { type: 'signed-out'; notice: AuthNotice | null };

export const LEGACY_SESSION_KEY = 'tripsplit.session';
const SIGNED_IN_HINT_KEY = 'tripsplit.signed-in';
const CHANNEL_NAME = 'tripsplit.auth';
const REFRESH_LOCK = 'tripsplit.refresh';
const REFRESH_LEAD_MS = 60_000;
const MIN_REFRESH_DELAY_MS = 5_000;
const TRANSIENT_RETRY_MS = 15_000;
const RATE_LIMITED_STATUS = 429;
const SERVER_ERROR_STATUS = 500;
const SERVER_STATE: AuthState = { status: 'loading', user: null, notice: null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isChannelMessage(value: unknown): value is ChannelMessage {
  return isRecord(value) && (value.type === 'signed-in' || value.type === 'signed-out');
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    return;
  }
}

function isTransient(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  return error.status === 0 || error.status === RATE_LIMITED_STATUS || error.status >= SERVER_ERROR_STATUS;
}

export function noticeFor(reason: SessionRevokeReason): AuthNotice | null {
  return reason === 'SIGNED_OUT' ? null : reason;
}

export class AuthStore {
  private state: AuthState = SERVER_STATE;
  private accessToken: string | null = null;
  private expiresAt = 0;
  private inflight: Promise<boolean> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private channel: BroadcastChannel | null = null;
  private started = false;
  private readonly listeners = new Set<() => void>();
  private readonly signOutListeners = new Set<(notice: AuthNotice | null) => void>();
  private readonly transport = new ApiClient(() => this.accessToken);

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): AuthState => this.state;

  getServerSnapshot = (): AuthState => SERVER_STATE;

  token(): string | null {
    return this.accessToken;
  }

  tokenExpiresAt(): number {
    return this.expiresAt;
  }

  start(): void {
    if (this.started || typeof window === 'undefined') return;
    this.started = true;
    if (typeof BroadcastChannel === 'function') {
      this.channel = new BroadcastChannel(CHANNEL_NAME);
      this.channel.onmessage = (event: MessageEvent<unknown>) => this.onChannel(event.data);
    }
    if (readStorage(SIGNED_IN_HINT_KEY) === '1') void this.refresh();
    else this.set({ status: 'anonymous', user: null, notice: null });
  }

  refresh(): Promise<boolean> {
    if (!this.inflight) {
      this.inflight = this.withLock(() => this.runRefresh()).finally(() => {
        this.inflight = null;
      });
    }
    return this.inflight;
  }

  signIn(session: SessionDto): void {
    this.apply(session);
    writeStorage(LEGACY_SESSION_KEY, null);
    this.post({ type: 'signed-in' });
  }

  async signOut(): Promise<void> {
    await this.transport.logout().catch(() => null);
    this.clear(null);
    this.post({ type: 'signed-out', notice: null });
  }

  revoke(reason: SessionRevokeReason): void {
    if (this.state.status !== 'authenticated') return;
    const notice = noticeFor(reason);
    this.clear(notice);
    this.post({ type: 'signed-out', notice });
  }

  rejected(code: ApiErrorCode): void {
    if (this.state.status !== 'authenticated') return;
    const notice: AuthNotice = code === 'SESSION_REVOKED' ? 'SIGNED_IN_ELSEWHERE' : 'EXPIRED';
    this.clear(notice);
    this.post({ type: 'signed-out', notice });
  }

  updateUser(user: AccountDto): void {
    if (this.state.user?.id !== user.id) return;
    this.set({ ...this.state, user });
  }

  dismissNotice(): void {
    if (this.state.notice !== null) this.set({ ...this.state, notice: null });
  }

  onSignOut(listener: (notice: AuthNotice | null) => void): () => void {
    this.signOutListeners.add(listener);
    return () => {
      this.signOutListeners.delete(listener);
    };
  }

  legacyGuestToken(): string | null {
    const raw = readStorage(LEGACY_SESSION_KEY);
    if (!raw) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      return isRecord(parsed) && typeof parsed.token === 'string' && parsed.token.length > 0 ? parsed.token : null;
    } catch {
      return null;
    }
  }

  private async runRefresh(): Promise<boolean> {
    try {
      this.apply(await this.transport.refresh());
      return true;
    } catch (error) {
      if (isTransient(error)) {
        if (this.state.status === 'loading') this.set({ status: 'anonymous', user: null, notice: null });
        if (this.state.status === 'authenticated') this.retrySoon();
        return false;
      }
      const revoked = error instanceof ApiError && error.code === 'SESSION_REVOKED';
      this.clear(revoked ? 'SIGNED_IN_ELSEWHERE' : this.state.status === 'authenticated' ? 'EXPIRED' : null);
      return false;
    }
  }

  private apply(session: SessionDto): void {
    this.accessToken = session.accessToken;
    this.expiresAt = Date.parse(session.expiresAt);
    writeStorage(SIGNED_IN_HINT_KEY, '1');
    this.set({ status: 'authenticated', user: session.user, notice: null });
    this.schedule();
  }

  private clear(notice: AuthNotice | null): void {
    const wasSignedIn = this.state.status === 'authenticated';
    this.accessToken = null;
    this.expiresAt = 0;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    writeStorage(SIGNED_IN_HINT_KEY, null);
    this.set({ status: 'anonymous', user: null, notice });
    if (wasSignedIn) for (const listener of this.signOutListeners) listener(notice);
  }

  private schedule(): void {
    this.setTimer(Math.max(this.expiresAt - Date.now() - REFRESH_LEAD_MS, MIN_REFRESH_DELAY_MS));
  }

  private retrySoon(): void {
    this.setTimer(TRANSIENT_RETRY_MS);
  }

  private setTimer(delay: number): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.refresh(), delay);
  }

  private async withLock(run: () => Promise<boolean>): Promise<boolean> {
    if (typeof navigator !== 'undefined' && navigator.locks) return navigator.locks.request(REFRESH_LOCK, run);
    return run();
  }

  private onChannel(data: unknown): void {
    if (!isChannelMessage(data)) return;
    if (data.type === 'signed-in') void this.refresh();
    else this.clear(data.notice);
  }

  private post(message: ChannelMessage): void {
    this.channel?.postMessage(message);
  }

  private set(next: AuthState): void {
    this.state = next;
    for (const listener of this.listeners) listener();
  }
}

export const authStore = new AuthStore();
