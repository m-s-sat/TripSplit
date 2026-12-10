import { looksLikeEmail, normaliseEmail, normaliseUsername } from '@tripsplit/shared';

export type DraftTarget = 'login' | 'signup' | 'forgot';

export interface GoogleSignupTicket {
  signupToken: string;
  email: string;
  name: string;
  suggestedUsername: string;
}

export interface AuthDraft {
  identifier?: string;
  name?: string;
  username?: string;
  email?: string;
  password?: string;
  google?: GoogleSignupTicket;
}

interface StoredDraft {
  draft: AuthDraft;
  savedAt: number;
}

export const DRAFT_TTL_MS = 10 * 60_000;

const drafts = new Map<DraftTarget, StoredDraft>();

export function setAuthDraft(target: DraftTarget, draft: AuthDraft, now: number = Date.now()): void {
  drafts.set(target, { draft: { ...draft }, savedAt: now });
}

export function readAuthDraft(target: DraftTarget, now: number = Date.now()): AuthDraft | null {
  const stored = drafts.get(target);
  if (!stored) return null;
  if (now - stored.savedAt > DRAFT_TTL_MS) {
    drafts.delete(target);
    return null;
  }
  return { ...stored.draft };
}

export function clearAuthDraft(target?: DraftTarget): void {
  if (target) drafts.delete(target);
  else drafts.clear();
}

export function draftFromIdentifier(identifier: string, password?: string): AuthDraft {
  const value = identifier.trim();
  const draft: AuthDraft = password ? { password } : {};
  if (!value) return draft;
  if (looksLikeEmail(value)) return { ...draft, email: normaliseEmail(value) };
  return { ...draft, username: normaliseUsername(value) };
}
