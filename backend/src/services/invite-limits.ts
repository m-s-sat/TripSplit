import { TooManyRequestsError } from '../core/errors';
import type { KeyValueStore } from '../infra/store/key-value-store';

export const INVITE_COOLDOWN_SECONDS = 10 * 60;
export const INVITES_PER_DAY = 30;

export function dailyInviteKey(userId: string): string {
  return `invite:daily:${userId}`;
}

export async function consumeDailyInvite(store: KeyValueStore, userId: string, message: string): Promise<void> {
  if ((await store.incr(dailyInviteKey(userId), 24 * 3600)) > INVITES_PER_DAY) throw new TooManyRequestsError(message);
}

export const DAILY_INVITE_LIMIT = `You can send up to ${INVITES_PER_DAY} invites a day. Try again tomorrow or share the invite link.`;
