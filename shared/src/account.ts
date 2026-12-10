import { addDays } from './time';
import type { Role, TripSummaryDto, UserDto } from './types';

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 20;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const OTP_LENGTH = 6;
export const TRIP_RETENTION_DAYS = 90;
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
export const REFRESH_TOKEN_TTL_DAYS = 30;
export const CLIENT_HEADER = 'X-TripSplit-Client';
export const CLIENT_HEADER_VALUE = 'web';

export const OTP_PURPOSES = ['SIGNUP', 'LOGIN', 'RESET'] as const;
export type OtpPurpose = (typeof OTP_PURPOSES)[number];

export const OTP_REQUEST_PURPOSES = ['LOGIN', 'RESET'] as const;
export type OtpRequestPurpose = (typeof OTP_REQUEST_PURPOSES)[number];

export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  'admin',
  'administrator',
  'api',
  'app',
  'demo',
  'help',
  'join',
  'login',
  'logout',
  'me',
  'new',
  'null',
  'profile',
  'root',
  'settings',
  'signin',
  'signup',
  'support',
  'system',
  'trip',
  'trips',
  'tripsplit',
  'undefined',
  'user',
  'users',
  'www',
]);

const USERNAME_CHARACTERS = /^[a-z0-9_.]+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normaliseUsername(value: string): string {
  return value.trim().replace(/^@+/, '').toLowerCase();
}

export function usernameProblem(username: string): string | null {
  if (username.length < USERNAME_MIN_LENGTH) return `Use at least ${USERNAME_MIN_LENGTH} characters`;
  if (username.length > USERNAME_MAX_LENGTH) return `Use ${USERNAME_MAX_LENGTH} characters or fewer`;
  if (!USERNAME_CHARACTERS.test(username)) return 'Use only letters, numbers, dots and underscores';
  if (!/^[a-z]/.test(username)) return 'Start with a letter';
  if (username.includes('..') || username.endsWith('.')) return 'Dots cannot repeat or come last';
  if (RESERVED_USERNAMES.has(username)) return 'That username is reserved';
  return null;
}

export function usernameSeed(source: string): string {
  const cleaned = source
    .toLowerCase()
    .split('@')[0]
    .normalize('NFKD')
    .replace(/[^a-z0-9_.]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^[^a-z]+/, '')
    .slice(0, USERNAME_MAX_LENGTH - 4)
    .replace(/\.+$/, '');
  return cleaned.length >= USERNAME_MIN_LENGTH ? cleaned : `${cleaned}trip`.slice(0, USERNAME_MAX_LENGTH - 4);
}

export function normaliseEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function looksLikeEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

export function passwordProblem(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) return `Use at least ${PASSWORD_MIN_LENGTH} characters`;
  if (password.length > PASSWORD_MAX_LENGTH) return `Use ${PASSWORD_MAX_LENGTH} characters or fewer`;
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Mix letters and numbers';
  return null;
}

export function retentionDate(endDate: string): string {
  return addDays(endDate, TRIP_RETENTION_DAYS);
}

export interface AccountDto extends UserDto {
  username: string | null;
  email: string | null;
  hasPassword: boolean;
  googleLinked: boolean;
  createdAt: string;
}

export interface SessionDto {
  accessToken: string;
  expiresAt: string;
  user: AccountDto;
  mergedTrips: number;
}

export interface UsernameCheckDto {
  username: string;
  available: boolean;
  reason: string | null;
  suggestions: string[];
}

export interface OtpSentDto {
  email: string;
  purpose: OtpPurpose;
  expiresInSeconds: number;
  resendInSeconds: number;
}

export interface GoogleSessionResult {
  kind: 'SESSION';
  session: SessionDto;
  linked: boolean;
}

export interface GoogleSignupResult {
  kind: 'SIGNUP';
  signupToken: string;
  email: string;
  name: string;
  suggestedUsername: string;
}

export type GoogleAuthResult = GoogleSessionResult | GoogleSignupResult;

export interface PasswordResetTicketDto {
  resetToken: string;
  expiresInSeconds: number;
}

export interface PublicUserDto {
  id: string;
  username: string;
  name: string;
  inTrip: boolean;
  invitationId: string | null;
}

export const USER_SEARCH_KINDS = ['USERNAME', 'EMAIL'] as const;
export type UserSearchKind = (typeof USER_SEARCH_KINDS)[number];

export interface UserSearchDto {
  query: string;
  kind: UserSearchKind;
  users: PublicUserDto[];
}

export interface EmailInviteDto {
  email: string;
  resendInSeconds: number;
}

export const TRIP_DELETE_MODES = ['DELETE', 'EXIT'] as const;
export type TripDeleteMode = (typeof TRIP_DELETE_MODES)[number];

export interface TripHistoryDto extends TripSummaryDto {
  role: Role;
  joinedAt: string;
  settled: boolean;
  deleteMode: TripDeleteMode;
  canDelete: boolean;
  deleteBlockedReason: string | null;
  deletesOn: string;
}

export interface TripDeleteResultDto {
  tripId: string;
  mode: 'DELETED' | 'EXITED';
}
