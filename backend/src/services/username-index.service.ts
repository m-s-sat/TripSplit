import { randomInt, randomUUID } from 'node:crypto';
import { isNotNull } from 'drizzle-orm';
import { z } from 'zod';
import { PrefixTrie, USERNAME_MAX_LENGTH, usernameProblem } from '@tripsplit/shared';
import type { Db } from '../db/client';
import { users } from '../db/schema';
import type { KeyValueStore } from '../infra/store/key-value-store';

export const USERNAMES_CHANNEL = 'usernames';

const messageSchema = z.object({
  op: z.enum(['add', 'remove']),
  username: z.string().min(1).max(64),
  from: z.string(),
});

type IndexMessage = z.infer<typeof messageSchema>;

function fit(base: string, suffix: string): string {
  return `${base.slice(0, Math.max(0, USERNAME_MAX_LENGTH - suffix.length))}${suffix}`;
}

export class UsernameIndex {
  private trie = new PrefixTrie();
  private readonly instanceId = randomUUID();
  private subscribed = false;

  constructor(
    private readonly db: Db,
    private readonly store: KeyValueStore,
  ) {}

  get size(): number {
    return this.trie.size;
  }

  async load(): Promise<void> {
    const rows = await this.db.select({ username: users.username }).from(users).where(isNotNull(users.username));
    const trie = new PrefixTrie();
    for (const row of rows) if (row.username) trie.add(row.username);
    this.trie = trie;
    if (this.subscribed) return;
    this.subscribed = true;
    await this.store.subscribe(USERNAMES_CHANNEL, (message) => this.receive(message));
  }

  isTaken(username: string): boolean {
    return this.trie.has(username);
  }

  search(prefix: string, limit: number): string[] {
    if (prefix.length === 0) return [];
    return this.trie.withPrefix(prefix, limit);
  }

  suggest(base: string, limit = 3): string[] {
    return this.trie.firstMissing(this.candidates(base), limit);
  }

  async add(username: string): Promise<void> {
    this.trie.add(username);
    await this.broadcast({ op: 'add', username, from: this.instanceId });
  }

  async remove(username: string): Promise<void> {
    this.trie.remove(username);
    await this.broadcast({ op: 'remove', username, from: this.instanceId });
  }

  private *candidates(base: string): Generator<string> {
    const seen = new Set<string>();
    const offer = function* (value: string): Generator<string> {
      if (seen.has(value) || usernameProblem(value) !== null) return;
      seen.add(value);
      yield value;
    };
    const twoDigits = () => String(randomInt(10, 100));
    const threeDigits = () => String(randomInt(100, 1000));
    yield* offer(fit(base, twoDigits()));
    yield* offer(fit(base, `_${twoDigits()}`));
    yield* offer(fit(base, '.trips'));
    yield* offer(fit(base, threeDigits()));
    yield* offer(fit(base, `_${threeDigits()}`));
    yield* offer(fit(base, '.travels'));
    yield* offer(fit(base, `.${twoDigits()}`));
    for (let attempt = 0; attempt < 40; attempt++) yield* offer(fit(base, String(randomInt(10, 10_000))));
    for (let n = 1; n < 1000; n++) yield* offer(fit(base, String(n)));
  }

  private async broadcast(message: IndexMessage): Promise<void> {
    try {
      await this.store.publish(USERNAMES_CHANNEL, JSON.stringify(message));
    } catch (error) {
      console.error('Could not share a username change', error);
    }
  }

  private receive(raw: string): void {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return;
    }
    const message = messageSchema.safeParse(parsed);
    if (!message.success || message.data.from === this.instanceId) return;
    if (message.data.op === 'add') this.trie.add(message.data.username);
    else this.trie.remove(message.data.username);
  }
}
