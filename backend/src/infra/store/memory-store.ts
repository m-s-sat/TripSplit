import type { Clock } from '../clock';
import { NO_EXPIRY, type KeyValueStore, type MessageHandler, type SetOptions } from './key-value-store';

interface Entry {
  value: string;
  expiresAt: number | null;
}

export class MemoryStore implements KeyValueStore {
  private readonly entries = new Map<string, Entry>();
  private readonly handlers = new Map<string, Set<MessageHandler>>();

  constructor(private readonly now: Clock = Date.now) {}

  async get(key: string): Promise<string | null> {
    return this.live(key)?.value ?? null;
  }

  async set(key: string, value: string, options: SetOptions = {}): Promise<boolean> {
    if (options.onlyIfAbsent && this.live(key)) return false;
    this.entries.set(key, { value, expiresAt: this.expiry(options.ttlSeconds) });
    return true;
  }

  async del(key: string): Promise<void> {
    this.entries.delete(key);
  }

  async take(key: string): Promise<string | null> {
    const entry = this.live(key);
    this.entries.delete(key);
    return entry?.value ?? null;
  }

  async incr(key: string, ttlSeconds: number): Promise<number> {
    const entry = this.live(key);
    if (!entry) {
      this.entries.set(key, { value: '1', expiresAt: this.expiry(ttlSeconds) });
      return 1;
    }
    const next = (Number.parseInt(entry.value, 10) || 0) + 1;
    entry.value = String(next);
    return next;
  }

  async ttl(key: string): Promise<number> {
    const entry = this.live(key);
    if (!entry) return 0;
    if (entry.expiresAt === null) return NO_EXPIRY;
    return Math.max(1, Math.ceil((entry.expiresAt - this.now()) / 1000));
  }

  async publish(channel: string, message: string): Promise<void> {
    const handlers = this.handlers.get(channel);
    if (!handlers) return;
    for (const handler of [...handlers]) queueMicrotask(() => handler(message));
  }

  async subscribe(channel: string, handler: MessageHandler): Promise<void> {
    const handlers = this.handlers.get(channel) ?? new Set<MessageHandler>();
    handlers.add(handler);
    this.handlers.set(channel, handlers);
  }

  async close(): Promise<void> {
    this.entries.clear();
    this.handlers.clear();
  }

  private expiry(ttlSeconds: number | undefined): number | null {
    return ttlSeconds !== undefined && ttlSeconds > 0 ? this.now() + ttlSeconds * 1000 : null;
  }

  private live(key: string): Entry | null {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return null;
    }
    return entry;
  }
}
