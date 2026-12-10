'use client';

import { useMemo, useSyncExternalStore } from 'react';
import type { AccountDto, DemoPersona, DemoStartDto, UserDto } from '@tripsplit/shared';
import { ApiClient } from './api';
import { authStore, type AuthNotice, type AuthStatus } from './auth';

export interface DemoState {
  tripId: string;
  personas: DemoPersona[];
  activeMemberId: string;
}

export interface DemoSnapshot {
  loaded: boolean;
  demo: DemoState | null;
}

export interface SessionState {
  ready: boolean;
  status: AuthStatus;
  account: AccountDto | null;
  viewer: UserDto | null;
  demo: DemoState | null;
  notice: AuthNotice | null;
}

const DEMO_KEY = 'tripsplit.demo';
const SERVER_DEMO: DemoSnapshot = { loaded: false, demo: null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isPersona(value: unknown): value is DemoPersona {
  return (
    isRecord(value) &&
    typeof value.userId === 'string' &&
    typeof value.memberId === 'string' &&
    typeof value.name === 'string' &&
    typeof value.color === 'string' &&
    typeof value.token === 'string' &&
    (value.role === 'ADMIN' || value.role === 'MEMBER')
  );
}

function parseDemo(value: unknown): DemoState | null {
  if (!isRecord(value) || typeof value.tripId !== 'string' || typeof value.activeMemberId !== 'string') return null;
  if (!Array.isArray(value.personas) || value.personas.length === 0 || !value.personas.every(isPersona)) return null;
  return { tripId: value.tripId, personas: value.personas, activeMemberId: value.activeMemberId };
}

function readDemo(): DemoState | null {
  try {
    const raw = window.localStorage.getItem(DEMO_KEY);
    return raw ? parseDemo(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function writeDemo(demo: DemoState | null): void {
  try {
    if (demo === null) window.localStorage.removeItem(DEMO_KEY);
    else window.localStorage.setItem(DEMO_KEY, JSON.stringify(demo));
  } catch {
    return;
  }
}

export function personaUser(persona: DemoPersona): UserDto {
  return { id: persona.userId, name: persona.name, upiId: `${persona.name.toLowerCase()}@demo` };
}

export class DemoStore {
  private state: DemoSnapshot = SERVER_DEMO;
  private readonly listeners = new Set<() => void>();

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    const onStorage = (event: StorageEvent) => {
      if (event.key === DEMO_KEY) this.set(readDemo());
    };
    window.addEventListener('storage', onStorage);
    return () => {
      this.listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  };

  getSnapshot = (): DemoSnapshot => {
    if (!this.state.loaded && typeof window !== 'undefined') this.state = { loaded: true, demo: readDemo() };
    return this.state;
  };

  getServerSnapshot = (): DemoSnapshot => SERVER_DEMO;

  persona(): DemoPersona | null {
    const demo = this.getSnapshot().demo;
    return demo?.personas.find((p) => p.memberId === demo.activeMemberId) ?? null;
  }

  token(): string | null {
    return this.persona()?.token ?? null;
  }

  start(result: DemoStartDto): void {
    this.set({ tripId: result.tripId, personas: result.personas, activeMemberId: result.personas[0].memberId });
  }

  switchPersona(memberId: string): void {
    const demo = this.getSnapshot().demo;
    if (!demo || !demo.personas.some((p) => p.memberId === memberId)) return;
    this.set({ ...demo, activeMemberId: memberId });
  }

  exit(): void {
    this.set(null);
  }

  private set(demo: DemoState | null): void {
    writeDemo(demo);
    this.state = { loaded: true, demo };
    for (const listener of this.listeners) listener();
  }
}

export const demoStore = new DemoStore();

export function currentToken(): string | null {
  return demoStore.token() ?? authStore.token();
}

export const api = new ApiClient(currentToken, {
  refresh: () => (demoStore.token() ? Promise.resolve(false) : authStore.refresh()),
  rejected: (code) => {
    if (!demoStore.token()) authStore.rejected(code);
  },
});

export function useSession(): SessionState {
  const auth = useSyncExternalStore(authStore.subscribe, authStore.getSnapshot, authStore.getServerSnapshot);
  const demo = useSyncExternalStore(demoStore.subscribe, demoStore.getSnapshot, demoStore.getServerSnapshot);
  return useMemo(() => {
    const active = demo.demo;
    const persona = active?.personas.find((p) => p.memberId === active.activeMemberId) ?? null;
    return {
      ready: demo.loaded && (persona !== null || auth.status !== 'loading'),
      status: auth.status,
      account: auth.user,
      viewer: persona ? personaUser(persona) : auth.user,
      demo: active,
      notice: auth.notice,
    };
  }, [auth, demo]);
}
