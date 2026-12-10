import type { AccountDto, ActivityDto, ExpenseCore, LegDto, MemberDto, StopDto, TransferDto, TripDto, UserDto } from '@tripsplit/shared';
import type {
  ActivityRow,
  ExpenseRow,
  LegRow,
  MemberRow,
  ParticipantRow,
  PeriodRow,
  StopRow,
  TransferRow,
  TripRow,
  UserRow,
} from '../db/schema';

export const iso = (value: Date): string => value.toISOString();
export const isoOrNull = (value: Date | null): string | null => (value ? value.toISOString() : null);
export const toDate = (value: string): Date => new Date(value);
export const toDateOrNull = (value: string | null | undefined): Date | null => (value ? new Date(value) : null);

export function toUserDto(row: UserRow): UserDto {
  return { id: row.id, name: row.name, upiId: row.upiId };
}

export function toAccountDto(row: UserRow): AccountDto {
  return {
    id: row.id,
    name: row.name,
    upiId: row.upiId,
    username: row.username,
    email: row.email,
    hasPassword: row.passwordHash !== null,
    googleLinked: row.googleId !== null,
    createdAt: iso(row.createdAt),
  };
}

export function toTripDto(row: TripRow): TripDto {
  return {
    id: row.id,
    name: row.name,
    originLabel: row.originLabel,
    destinationLabel: row.destinationLabel,
    startDate: row.startDate,
    endDate: row.endDate,
    currency: row.currency,
    timezone: row.timezone,
    joinCode: row.joinCode,
    status: row.status,
    closedAt: isoOrNull(row.closedAt),
    createdAt: iso(row.createdAt),
    version: row.version,
    isDemo: row.isDemo,
  };
}

export function toMemberDto(row: MemberRow, periods: PeriodRow[], upiId: string | null): MemberDto {
  return {
    id: row.id,
    userId: row.userId,
    displayName: row.displayName,
    role: row.role,
    color: row.color,
    joinedAt: iso(row.joinedAt),
    upiId,
    periods: periods
      .filter((p) => p.memberId === row.id)
      .sort((a, b) => a.activeFrom.getTime() - b.activeFrom.getTime())
      .map((p) => ({ id: p.id, activeFrom: iso(p.activeFrom), activeUntil: isoOrNull(p.activeUntil) })),
    exitedAt: isoOrNull(row.exitedAt),
    version: row.version,
  };
}

export function toStopDto(row: StopRow): StopDto {
  return {
    id: row.id,
    name: row.name,
    lat: row.lat,
    lng: row.lng,
    orderKey: row.orderKey,
    pinned: row.pinned,
    arriveAt: isoOrNull(row.arriveAt),
    departAt: isoOrNull(row.departAt),
    stayMinutes: row.stayMinutes,
    notes: row.notes,
    version: row.version,
  };
}

export function toLegDto(row: LegRow): LegDto {
  return { id: row.id, fromStopId: row.fromStopId, toStopId: row.toStopId, mode: row.mode, notes: row.notes, version: row.version };
}

export function toExpenseCore(row: ExpenseRow, participants: ParticipantRow[]): ExpenseCore {
  return {
    id: row.id,
    amountMinor: row.amountMinor,
    occurredAt: iso(row.occurredAt),
    paidByMemberId: row.paidByMemberId,
    splitType: row.splitType,
    scope: row.scope,
    isFixed: row.isFixed,
    participants: participants.map((p) => ({ memberId: p.memberId, kind: p.kind, exactMinor: p.exactMinor, weight: p.weight })),
  };
}

export function toTransferDto(row: TransferRow): TransferDto {
  return {
    id: row.id,
    fromMemberId: row.fromMemberId,
    toMemberId: row.toMemberId,
    amountMinor: row.amountMinor,
    paidAt: iso(row.paidAt),
    method: row.method,
    createdAt: iso(row.createdAt),
  };
}

export function toActivityDto(row: ActivityRow): ActivityDto {
  return { id: row.id, actorMemberId: row.actorMemberId, type: row.type, message: row.message, createdAt: iso(row.createdAt) };
}
