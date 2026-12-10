import type { PendingInvitationDto } from './notifications';
import type { ActivityType } from './realtime';

export const CATEGORIES = ['STAY', 'FOOD', 'TRANSPORT', 'ACTIVITIES', 'SHOPPING', 'OTHER'] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_INFO: Record<Category, { label: string; color: string }> = {
  STAY: { label: 'Stay', color: '#4338CA' },
  FOOD: { label: 'Food', color: '#C2410C' },
  TRANSPORT: { label: 'Transport', color: '#0E7490' },
  ACTIVITIES: { label: 'Activities', color: '#7C3AED' },
  SHOPPING: { label: 'Shopping', color: '#BE185D' },
  OTHER: { label: 'Other', color: '#78716C' },
};

export const SPLIT_TYPES = ['EQUAL', 'EXACT', 'SHARES'] as const;
export type SplitType = (typeof SPLIT_TYPES)[number];

export const SCOPES = ['ALL', 'CUSTOM'] as const;
export type Scope = (typeof SCOPES)[number];

export const PARTICIPANT_KINDS = ['SELECTED', 'FORCED_IN', 'EXCLUDED'] as const;
export type ParticipantKind = (typeof PARTICIPANT_KINDS)[number];

export const ROLES = ['ADMIN', 'MEMBER'] as const;
export type Role = (typeof ROLES)[number];

export const TRIP_STATUSES = ['OPEN', 'CLOSED'] as const;
export type TripStatus = (typeof TRIP_STATUSES)[number];

export const TRAVEL_MODES = ['CAR', 'BUS', 'TRAIN', 'FLIGHT', 'BIKE', 'WALK'] as const;
export type TravelMode = (typeof TRAVEL_MODES)[number];

export const TRANSFER_METHODS = ['UPI', 'CASH', 'OTHER'] as const;
export type TransferMethod = (typeof TRANSFER_METHODS)[number];

export const MEMBER_COLORS = ['#4338CA', '#BE185D', '#0E7490', '#B45309', '#7C3AED', '#15803D', '#C2410C', '#0F766E', '#9333EA', '#1D4ED8'];

export interface ParticipantInput {
  memberId: string;
  kind: ParticipantKind;
  exactMinor?: number | null;
  weight?: number | null;
}

export interface ExpenseCore {
  id: string;
  amountMinor: number;
  occurredAt: string;
  paidByMemberId: string;
  splitType: SplitType;
  scope: Scope;
  isFixed: boolean;
  participants: ParticipantInput[];
}

export interface TransferCore {
  id: string;
  fromMemberId: string;
  toMemberId: string;
  amountMinor: number;
  paidAt: string;
}

export interface PeriodDto {
  id: string;
  activeFrom: string;
  activeUntil: string | null;
}

export interface MemberDto {
  id: string;
  userId: string | null;
  displayName: string;
  role: Role;
  color: string;
  joinedAt: string;
  upiId: string | null;
  periods: PeriodDto[];
  exitedAt: string | null;
  version: number;
}

export interface TripDto {
  id: string;
  name: string;
  originLabel: string;
  destinationLabel: string;
  startDate: string;
  endDate: string;
  currency: string;
  timezone: string;
  joinCode: string;
  status: TripStatus;
  closedAt: string | null;
  createdAt: string;
  version: number;
  isDemo: boolean;
}

export interface StopDto {
  id: string;
  name: string;
  lat: number | null;
  lng: number | null;
  orderKey: string;
  pinned: 'ORIGIN' | 'DESTINATION' | null;
  arriveAt: string | null;
  departAt: string | null;
  stayMinutes: number | null;
  notes: string;
  version: number;
}

export interface LegDto {
  id: string;
  fromStopId: string;
  toStopId: string;
  mode: TravelMode;
  notes: string;
  version: number;
}

export interface ExpenseDto extends ExpenseCore {
  title: string;
  category: Category;
  stopId: string | null;
  notes: string;
  createdByMemberId: string | null;
  createdAt: string;
  version: number;
  shares: Record<string, number>;
  needsReview: boolean;
  reviewReason: string | null;
}

export interface TransferDto extends TransferCore {
  method: TransferMethod;
  createdAt: string;
}

export interface ActivityDto {
  id: string;
  actorMemberId: string | null;
  type: ActivityType;
  message: string;
  createdAt: string;
}

export interface MemberLedger {
  paid: number;
  consumed: number;
  sent: number;
  received: number;
  net: number;
}

export interface PlannedTransfer {
  fromMemberId: string;
  toMemberId: string;
  amountMinor: number;
}

export interface TripSnapshot {
  trip: TripDto;
  me: { memberId: string; role: Role };
  members: MemberDto[];
  stops: StopDto[];
  legs: LegDto[];
  expenses: ExpenseDto[];
  transfers: TransferDto[];
  activity: ActivityDto[];
  invitations: PendingInvitationDto[];
  ledger: Record<string, MemberLedger>;
  plan: PlannedTransfer[];
  settled: boolean;
  totalMinor: number;
}

export interface TripSummaryDto {
  id: string;
  name: string;
  originLabel: string;
  destinationLabel: string;
  startDate: string;
  endDate: string;
  currency: string;
  status: TripStatus;
  memberCount: number;
  totalMinor: number;
  myNet: number;
  isDemo: boolean;
}

export interface UserDto {
  id: string;
  name: string;
  upiId: string | null;
}

export const API_ERROR_CODES = [
  'BAD_REQUEST',
  'VALIDATION',
  'UNAUTHORIZED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'LOCKED',
  'RATE_LIMITED',
  'INTERNAL',
  'ACCOUNT_NOT_FOUND',
  'TOKEN_EXPIRED',
  'SESSION_REVOKED',
  'EMAIL_UNAVAILABLE',
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export interface ApiErrorBody {
  error: {
    code: ApiErrorCode;
    message: string;
    fields?: Record<string, string>;
  };
}

export interface AuthResponse {
  token: string;
  user: UserDto;
}

export interface JoinPreviewDto {
  trip: {
    id: string;
    name: string;
    originLabel: string;
    destinationLabel: string;
    startDate: string;
    endDate: string;
    timezone: string;
    currency: string;
    status: TripStatus;
  };
  members: Array<{ id: string; displayName: string; color: string; claimable: boolean }>;
  memberId: string | null;
}

export interface JoinResultDto {
  tripId: string;
  memberId: string;
}

export interface DemoPersona {
  userId: string;
  memberId: string;
  name: string;
  color: string;
  role: Role;
  token: string;
}

export interface DemoStartDto {
  tripId: string;
  personas: DemoPersona[];
}
