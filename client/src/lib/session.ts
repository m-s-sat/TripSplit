'use client';

import { useSyncExternalStore } from 'react';
import type { DemoPersona, DemoStartDto, UserDto } from '@tripsplit/shared';
import { ApiClient } from './api';

export interface Session {
  token: string;
  user: UserDto;
}

export interface DemoState {
  tripId: string;
  personas: DemoPersona[];
  activeMemberId: string;
  previous: Session | null;
}

export interface SessionState {
  ready: boolean;
  session: Session | null;
  demo: DemoState | null;
}

const SESSION_KEY = 'tripsplit.session';
const DEMO_KEY = 'tripsplit.demo';
const SERVER_STATE: SessionState = { ready: false, session: null, demo: null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isUser(value: unknown): value is UserDto {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    (value.upiId === null || typeof value.upiId === 'string')
  );
}

function isSession(value: unknown): value is Session {
  return isRecord(value) && typeof value.token === 'string' && isUser(value.user);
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

function isDemo(value: unknown): value is DemoState {
  return (
    isRecord(value) &&
    typeof value.tripId === 'string' &&
    typeof value.activeMemberId === 'string' &&
    Array.isArray(value.personas) &&
    value.personas.every(isPersona) &&
    (value.previous === null || isSession(value.previous))
  );
}

function read<T>(key: string, guard: (value: unknown) => value is T): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return guard(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function write(key: string, value: object | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}

class SessionStore {
  private state: SessionState = SERVER_STATE;
  private loaded = false;
  private readonly listeners = new Set<() => void>();

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    const onStorage = (event: StorageEvent) => {
      if (event.key === SESSION_KEY || event.key === DEMO_KEY) {
        this.loaded = false;
        this.emit();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      this.listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  };

  getSnapshot = (): SessionState => {
    if (!this.loaded && typeof window !== 'undefined') {
      this.loaded = true;
      this.state = { ready: true, session: read(SESSION_KEY, isSession), demo: read(DEMO_KEY, isDemo) };
    }
    return this.state;
  };

  getServerSnapshot = (): SessionState => SERVER_STATE;

  token(): string | null {
    return this.getSnapshot().session?.token ?? null;
  }

  setSession(session: Session | null): void {
    write(SESSION_KEY, session);
    this.update({ session });
  }

  updateUser(user: UserDto): void {
    const current = this.getSnapshot().session;
    if (current) this.setSession({ ...current, user });
  }

  startDemo(demo: DemoStartDto): void {
    const state = this.getSnapshot();
    const previous = state.demo ? state.demo.previous : state.session;
    const first = demo.personas[0];
    const next: DemoState = { tripId: demo.tripId, personas: demo.personas, activeMemberId: first.memberId, previous };
    write(DEMO_KEY, next);
    this.state = { ...this.state, demo: next };
    this.setSession(this.personaSession(first));
  }

  switchPersona(memberId: string): void {
    const demo = this.getSnapshot().demo;
    const persona = demo?.personas.find((p) => p.memberId === memberId);
    if (!demo || !persona) return;
    const next: DemoState = { ...demo, activeMemberId: memberId };
    write(DEMO_KEY, next);
    this.state = { ...this.state, demo: next };
    this.setSession(this.personaSession(persona));
  }

  exitDemo(): void {
    const demo = this.getSnapshot().demo;
    write(DEMO_KEY, null);
    this.state = { ...this.state, demo: null };
    this.setSession(demo?.previous ?? null);
  }

  private personaSession(persona: DemoPersona): Session {
    return { token: persona.token, user: { id: persona.userId, name: persona.name, upiId: `${persona.name.toLowerCase()}@demo` } };
  }

  private update(patch: Partial<SessionState>): void {
    this.state = { ...this.getSnapshot(), ...patch };
    this.emit();
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }
}

export const sessionStore = new SessionStore();
export const api = new ApiClient(() => sessionStore.token());

export function useSession(): SessionState {
  return useSyncExternalStore(sessionStore.subscribe, sessionStore.getSnapshot, sessionStore.getServerSnapshot);
}

export async function ensureSession(name: string): Promise<Session> {
  const existing = sessionStore.getSnapshot().session;
  if (existing) return existing;
  const auth = await api.guest(name);
  const session: Session = { token: auth.token, user: auth.user };
  sessionStore.setSession(session);
  return session;
}
