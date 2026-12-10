export interface SetOptions {
  ttlSeconds?: number;
  onlyIfAbsent?: boolean;
}

export type MessageHandler = (message: string) => void;

export interface KeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, options?: SetOptions): Promise<boolean>;
  del(key: string): Promise<void>;
  take(key: string): Promise<string | null>;
  incr(key: string, ttlSeconds: number): Promise<number>;
  ttl(key: string): Promise<number>;
  publish(channel: string, message: string): Promise<void>;
  subscribe(channel: string, handler: MessageHandler): Promise<void>;
  close(): Promise<void>;
}

export const NO_EXPIRY = -1;
