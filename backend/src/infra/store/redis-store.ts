import { Redis } from 'ioredis';
import type { KeyValueStore, MessageHandler, SetOptions } from './key-value-store';

const INCR_WITH_TTL = "local n = redis.call('INCR', KEYS[1]) if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end return n";

export class RedisStore implements KeyValueStore {
  private readonly client: Redis;
  private subscriber: Redis | null = null;
  private readonly handlers = new Map<string, Set<MessageHandler>>();

  constructor(
    url: string,
    private readonly prefix = 'tripsplit:',
  ) {
    this.client = new Redis(url, { maxRetriesPerRequest: 3, enableAutoPipelining: true });
    this.client.on('error', (error: Error) => console.error('Redis error', error.message));
  }

  get(key: string): Promise<string | null> {
    return this.client.get(this.key(key));
  }

  async set(key: string, value: string, options: SetOptions = {}): Promise<boolean> {
    const name = this.key(key);
    const ttl = options.ttlSeconds !== undefined && options.ttlSeconds > 0 ? Math.ceil(options.ttlSeconds) : null;
    let reply: string | null;
    if (ttl !== null && options.onlyIfAbsent) reply = await this.client.set(name, value, 'EX', ttl, 'NX');
    else if (ttl !== null) reply = await this.client.set(name, value, 'EX', ttl);
    else if (options.onlyIfAbsent) reply = await this.client.set(name, value, 'NX');
    else reply = await this.client.set(name, value);
    return reply === 'OK';
  }

  async del(key: string): Promise<void> {
    await this.client.del(this.key(key));
  }

  take(key: string): Promise<string | null> {
    return this.client.getdel(this.key(key));
  }

  async incr(key: string, ttlSeconds: number): Promise<number> {
    const reply: unknown = await this.client.eval(INCR_WITH_TTL, 1, this.key(key), Math.max(1, Math.ceil(ttlSeconds)));
    return Number(reply);
  }

  async ttl(key: string): Promise<number> {
    const seconds = await this.client.ttl(this.key(key));
    return seconds === -2 ? 0 : seconds;
  }

  async publish(channel: string, message: string): Promise<void> {
    await this.client.publish(this.key(channel), message);
  }

  async subscribe(channel: string, handler: MessageHandler): Promise<void> {
    const subscriber = this.ensureSubscriber();
    const name = this.key(channel);
    const handlers = this.handlers.get(name) ?? new Set<MessageHandler>();
    const first = handlers.size === 0;
    handlers.add(handler);
    this.handlers.set(name, handlers);
    if (first) await subscriber.subscribe(name);
  }

  async close(): Promise<void> {
    const subscriber = this.subscriber;
    this.subscriber = null;
    this.handlers.clear();
    await Promise.allSettled([this.client.quit(), subscriber ? subscriber.quit() : Promise.resolve('OK')]);
  }

  private ensureSubscriber(): Redis {
    if (this.subscriber) return this.subscriber;
    const subscriber = this.client.duplicate();
    subscriber.on('error', (error: Error) => console.error('Redis subscriber error', error.message));
    subscriber.on('message', (channel: string, message: string) => {
      for (const handler of this.handlers.get(channel) ?? []) handler(message);
    });
    this.subscriber = subscriber;
    return subscriber;
  }

  private key(name: string): string {
    return `${this.prefix}${name}`;
  }
}
