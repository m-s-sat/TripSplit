import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type {
  ActivityType,
  Category,
  InvitationStatus,
  NotificationType,
  ParticipantKind,
  Role,
  Scope,
  SplitType,
  TransferMethod,
  TravelMode,
  TripStatus,
} from '@tripsplit/shared';

const createdAt = () => timestamp('created_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow();
const updatedAt = () => timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull().defaultNow();
const instant = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const money = (name: string) => bigint(name, { mode: 'number' });

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    upiId: text('upi_id'),
    isDemo: boolean('is_demo').notNull().default(false),
    createdAt: createdAt(),
    username: text('username'),
    email: text('email'),
    passwordHash: text('password_hash'),
    googleId: text('google_id'),
    emailVerified: boolean('email_verified').notNull().default(false),
    tokenVersion: integer('token_version').notNull().default(0),
    refreshHash: text('refresh_hash'),
    refreshPrevHash: text('refresh_prev_hash'),
    refreshRotatedAt: instant('refresh_rotated_at'),
    refreshExpiresAt: instant('refresh_expires_at'),
  },
  (t) => [
    uniqueIndex('users_username_idx').on(t.username),
    uniqueIndex('users_email_idx').on(t.email),
    uniqueIndex('users_google_id_idx').on(t.googleId),
  ],
);

export const trips = pgTable(
  'trips',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    originLabel: text('origin_label').notNull(),
    destinationLabel: text('destination_label').notNull(),
    startDate: date('start_date', { mode: 'string' }).notNull(),
    endDate: date('end_date', { mode: 'string' }).notNull(),
    currency: text('currency').notNull(),
    timezone: text('timezone').notNull(),
    joinCode: text('join_code').notNull(),
    status: text('status').$type<TripStatus>().notNull().default('OPEN'),
    closedAt: instant('closed_at'),
    isDemo: boolean('is_demo').notNull().default(false),
    createdByUserId: text('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    version: integer('version').notNull().default(0),
  },
  (t) => [uniqueIndex('trips_join_code_idx').on(t.joinCode), index('trips_demo_idx').on(t.isDemo, t.updatedAt)],
);

export const members = pgTable(
  'members',
  {
    id: text('id').primaryKey(),
    tripId: text('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    displayName: text('display_name').notNull(),
    role: text('role').$type<Role>().notNull().default('MEMBER'),
    color: text('color').notNull(),
    joinedAt: createdAt(),
    version: integer('version').notNull().default(0),
    exitedAt: instant('exited_at'),
  },
  (t) => [uniqueIndex('members_trip_user_idx').on(t.tripId, t.userId), index('members_user_idx').on(t.userId)],
);

export const memberPeriods = pgTable(
  'member_periods',
  {
    id: text('id').primaryKey(),
    tripId: text('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    memberId: text('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    activeFrom: instant('active_from').notNull(),
    activeUntil: instant('active_until'),
    createdAt: createdAt(),
  },
  (t) => [index('member_periods_trip_idx').on(t.tripId), index('member_periods_member_idx').on(t.memberId)],
);

export const stops = pgTable(
  'stops',
  {
    id: text('id').primaryKey(),
    tripId: text('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    lat: doublePrecision('lat'),
    lng: doublePrecision('lng'),
    orderKey: text('order_key').notNull(),
    pinned: text('pinned').$type<'ORIGIN' | 'DESTINATION'>(),
    arriveAt: instant('arrive_at'),
    departAt: instant('depart_at'),
    stayMinutes: integer('stay_minutes'),
    notes: text('notes').notNull().default(''),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: instant('deleted_at'),
    version: integer('version').notNull().default(0),
  },
  (t) => [index('stops_trip_idx').on(t.tripId)],
);

export const legs = pgTable(
  'legs',
  {
    id: text('id').primaryKey(),
    tripId: text('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    fromStopId: text('from_stop_id')
      .notNull()
      .references(() => stops.id, { onDelete: 'cascade' }),
    toStopId: text('to_stop_id')
      .notNull()
      .references(() => stops.id, { onDelete: 'cascade' }),
    mode: text('mode').$type<TravelMode>().notNull(),
    notes: text('notes').notNull().default(''),
    updatedAt: updatedAt(),
    version: integer('version').notNull().default(0),
  },
  (t) => [uniqueIndex('legs_pair_idx').on(t.tripId, t.fromStopId, t.toStopId)],
);

export const expenses = pgTable(
  'expenses',
  {
    id: text('id').primaryKey(),
    tripId: text('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    amountMinor: money('amount_minor').notNull(),
    category: text('category').$type<Category>().notNull(),
    occurredAt: instant('occurred_at').notNull(),
    paidByMemberId: text('paid_by_member_id')
      .notNull()
      .references(() => members.id),
    splitType: text('split_type').$type<SplitType>().notNull(),
    scope: text('scope').$type<Scope>().notNull(),
    isFixed: boolean('is_fixed').notNull().default(false),
    stopId: text('stop_id').references(() => stops.id, { onDelete: 'set null' }),
    notes: text('notes').notNull().default(''),
    createdByMemberId: text('created_by_member_id').references(() => members.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    deletedAt: instant('deleted_at'),
    version: integer('version').notNull().default(0),
  },
  (t) => [index('expenses_trip_idx').on(t.tripId, t.occurredAt)],
);

export const expenseParticipants = pgTable(
  'expense_participants',
  {
    expenseId: text('expense_id')
      .notNull()
      .references(() => expenses.id, { onDelete: 'cascade' }),
    memberId: text('member_id')
      .notNull()
      .references(() => members.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<ParticipantKind>().notNull(),
    exactMinor: money('exact_minor'),
    weight: integer('weight'),
  },
  (t) => [primaryKey({ columns: [t.expenseId, t.memberId] })],
);

export const transfers = pgTable(
  'transfers',
  {
    id: text('id').primaryKey(),
    tripId: text('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    fromMemberId: text('from_member_id')
      .notNull()
      .references(() => members.id),
    toMemberId: text('to_member_id')
      .notNull()
      .references(() => members.id),
    amountMinor: money('amount_minor').notNull(),
    method: text('method').$type<TransferMethod>().notNull(),
    paidAt: instant('paid_at').notNull(),
    createdByMemberId: text('created_by_member_id').references(() => members.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
    deletedAt: instant('deleted_at'),
  },
  (t) => [index('transfers_trip_idx').on(t.tripId)],
);

export const activity = pgTable(
  'activity',
  {
    id: text('id').primaryKey(),
    tripId: text('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    actorMemberId: text('actor_member_id').references(() => members.id, { onDelete: 'set null' }),
    type: text('type').$type<ActivityType>().notNull(),
    message: text('message').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('activity_trip_idx').on(t.tripId, t.createdAt)],
);

export const tripInvitations = pgTable(
  'trip_invitations',
  {
    id: text('id').primaryKey(),
    tripId: text('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    inviterUserId: text('inviter_user_id').references(() => users.id, { onDelete: 'set null' }),
    inviterName: text('inviter_name').notNull(),
    inviteeUserId: text('invitee_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    activeFrom: instant('active_from').notNull(),
    status: text('status').$type<InvitationStatus>().notNull().default('PENDING'),
    createdAt: createdAt(),
    expiresAt: instant('expires_at').notNull(),
    respondedAt: instant('responded_at'),
  },
  (t) => [
    uniqueIndex('trip_invitations_pending_idx')
      .on(t.tripId, t.inviteeUserId)
      .where(sql`${t.status} = 'PENDING'`),
    index('trip_invitations_invitee_idx').on(t.inviteeUserId, t.status),
    index('trip_invitations_trip_idx').on(t.tripId, t.status),
  ],
);

export const notifications = pgTable(
  'notifications',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').$type<NotificationType>().notNull(),
    tripId: text('trip_id').references(() => trips.id, { onDelete: 'set null' }),
    tripName: text('trip_name').notNull(),
    actorName: text('actor_name'),
    subject: text('subject'),
    amountMinor: money('amount_minor'),
    currency: text('currency'),
    invitationId: text('invitation_id').references(() => tripInvitations.id, { onDelete: 'set null' }),
    readAt: instant('read_at'),
    createdAt: createdAt(),
  },
  (t) => [index('notifications_user_idx').on(t.userId, t.createdAt), index('notifications_created_idx').on(t.createdAt)],
);

export type UserRow = typeof users.$inferSelect;
export type TripRow = typeof trips.$inferSelect;
export type MemberRow = typeof members.$inferSelect;
export type PeriodRow = typeof memberPeriods.$inferSelect;
export type StopRow = typeof stops.$inferSelect;
export type LegRow = typeof legs.$inferSelect;
export type ExpenseRow = typeof expenses.$inferSelect;
export type ParticipantRow = typeof expenseParticipants.$inferSelect;
export type TransferRow = typeof transfers.$inferSelect;
export type ActivityRow = typeof activity.$inferSelect;
export type InvitationRow = typeof tripInvitations.$inferSelect;
export type NotificationRow = typeof notifications.$inferSelect;
