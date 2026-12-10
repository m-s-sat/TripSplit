import { PASSWORD_MIN_LENGTH, passwordProblem, type AccountTripEvent } from '@tripsplit/shared';
import { ApiError, errorMessage } from './api';

export const NO_ACCOUNT_MESSAGE = 'No account yet. Finish signing up below.';
export const USERNAME_TAKEN_MESSAGE = 'That username is taken. Pick another one.';
export const CONFLICT_STATUS = 409;

const SECONDS_PER_MINUTE = 60;

export interface SplitError {
  fields: Record<string, string>;
  message: string | null;
}

export function splitApiError(error: unknown, visible: readonly string[]): SplitError {
  if (!(error instanceof ApiError)) return { fields: {}, message: errorMessage(error) };
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(error.fields)) if (visible.includes(key)) fields[key] = value;
  return { fields, message: Object.keys(fields).length > 0 ? null : error.message };
}

export function isAccountMissing(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'ACCOUNT_NOT_FOUND';
}

export function isEmailTaken(error: unknown): boolean {
  return error instanceof ApiError && error.status === CONFLICT_STATUS && typeof error.fields.email === 'string';
}

export function movedTripsMessage(count: number): string | null {
  if (count <= 0) return null;
  return `Moved ${count} ${count === 1 ? 'trip' : 'trips'} from this device into your account`;
}

export function passwordHint(password: string): string {
  if (!password) return `At least ${PASSWORD_MIN_LENGTH} characters, mixing letters and numbers`;
  return passwordProblem(password) ?? 'Strong enough';
}

export function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / SECONDS_PER_MINUTE);
  const rest = safe % SECONDS_PER_MINUTE;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

export function expiryText(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / SECONDS_PER_MINUTE));
  return `It expires in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? '';
}

export function welcomeMessage(name: string): string {
  const first = firstName(name);
  return first ? `Welcome to TripSplit, ${first}` : 'Welcome to TripSplit';
}

export function accountTripMessage(event: AccountTripEvent): string {
  if (event.change === 'DELETED') return `${event.tripName} was deleted`;
  if (event.change === 'EXITED') return `You exited ${event.tripName}`;
  return event.byName ? `${event.byName} added you to ${event.tripName}` : `You joined ${event.tripName}`;
}
