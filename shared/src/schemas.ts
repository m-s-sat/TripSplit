import { z } from 'zod';
import {
  OTP_LENGTH,
  OTP_REQUEST_PURPOSES,
  looksLikeEmail,
  normaliseEmail,
  normaliseUsername,
  passwordProblem,
  usernameProblem,
} from './account';
import { CURRENCY_CODES } from './money';
import { diffDays, isValidTimeZone } from './time';
import { CATEGORIES, PARTICIPANT_KINDS, ROLES, SCOPES, SPLIT_TYPES, TRANSFER_METHODS, TRAVEL_MODES } from './types';

const MAX_MINOR = 100_000_000_000;

const text = () => z.string({ error: (issue) => (issue.input === undefined ? 'Required' : undefined) });

export const isoDate = text().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date');
export const isoDateTime = text().refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid date and time');
const id = text().min(1).max(64);
const name = (max: number) => text().trim().min(1, 'Required').max(max, `Keep it under ${max} characters`);
const notes = z.string().trim().max(500, 'Keep notes under 500 characters');

export const guestAuthSchema = z.object({ name: name(40) });

export const updateMeSchema = z.object({
  name: name(40).optional(),
  upiId: z
    .string()
    .trim()
    .max(80)
    .refine((value) => value === '' || /^[\w.-]{2,}@[a-zA-Z][\w.-]*$/.test(value), 'Use a UPI ID like name@bank')
    .optional(),
});

export const usernameField = text()
  .max(64, 'Use 20 characters or fewer')
  .transform(normaliseUsername)
  .superRefine((value, ctx) => {
    const problem = usernameProblem(value);
    if (problem) ctx.addIssue({ code: 'custom', message: problem });
  });

export const emailField = text()
  .trim()
  .min(1, 'Required')
  .max(254, 'That email is too long')
  .refine(looksLikeEmail, 'Enter a valid email address')
  .transform(normaliseEmail);

export const passwordField = text().superRefine((value, ctx) => {
  const problem = passwordProblem(value);
  if (problem) ctx.addIssue({ code: 'custom', message: problem });
});

const otpCode = text()
  .trim()
  .regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), `Enter the ${OTP_LENGTH} digit code`);
const guestToken = z.string().max(4096).optional();
const opaqueToken = text().min(16).max(256);

export const usernameCheckSchema = z.object({ username: text().max(64) });

export const signupStartSchema = z.object({
  name: name(40),
  username: usernameField,
  email: emailField,
  password: passwordField,
});

export const signupVerifySchema = z.object({ email: emailField, code: otpCode, guestToken });

export const loginSchema = z.object({
  identifier: text().trim().min(1, 'Required').max(254, 'That is too long'),
  password: text().min(1, 'Required').max(128, 'That is too long'),
  guestToken,
});

export const otpRequestSchema = z.object({ email: emailField, purpose: z.enum(OTP_REQUEST_PURPOSES) });

export const otpLoginSchema = z.object({ email: emailField, code: otpCode, guestToken });

export const googleAuthSchema = z.object({ credential: text().min(20).max(8192), guestToken });

export const googleSignupSchema = z.object({ signupToken: opaqueToken, username: usernameField, name: name(40), guestToken });

export const resetVerifySchema = z.object({ email: emailField, code: otpCode });

export const resetPasswordSchema = z.object({ resetToken: opaqueToken, password: passwordField });

export const userSearchSchema = z.object({ q: text().trim().min(1, 'Required').max(254), tripId: id.optional() });

export const sendInvitationSchema = z.object({ userId: id, activeFrom: isoDateTime });

export const notificationPageSchema = z.object({ cursor: text().max(120).optional() });

export const markNotificationsReadSchema = z.object({ ids: z.array(id).min(1).max(100) });

export const emailInviteSchema = z.object({ email: emailField });

const tripFields = {
  name: name(80),
  originLabel: name(80),
  destinationLabel: name(80),
  startDate: isoDate,
  endDate: isoDate,
  timezone: z.string().refine(isValidTimeZone, 'Unknown time zone'),
};

export const createTripSchema = z
  .object({
    ...tripFields,
    currency: z.enum(CURRENCY_CODES as [string, ...string[]]),
  })
  .refine((trip) => diffDays(trip.endDate, trip.startDate) >= 0, {
    message: 'End date must be on or after the start date',
    path: ['endDate'],
  })
  .refine((trip) => diffDays(trip.endDate, trip.startDate) <= 90, { message: 'Trips can be at most 90 days long', path: ['endDate'] });

export const updateTripSchema = z
  .object({ ...tripFields, version: z.number().int().nonnegative() })
  .refine((trip) => diffDays(trip.endDate, trip.startDate) >= 0, {
    message: 'End date must be on or after the start date',
    path: ['endDate'],
  })
  .refine((trip) => diffDays(trip.endDate, trip.startDate) <= 90, { message: 'Trips can be at most 90 days long', path: ['endDate'] });

export const joinTripSchema = z.object({
  name: name(40).optional(),
  activeFrom: isoDateTime,
  claimMemberId: id.optional(),
});

export const addMemberSchema = z.object({
  displayName: name(40),
  activeFrom: isoDateTime,
});

export const updateMemberSchema = z.object({
  displayName: name(40).optional(),
  role: z.enum(ROLES).optional(),
  activeFrom: isoDateTime.optional(),
  activeUntil: isoDateTime.nullable().optional(),
  version: z.number().int().nonnegative(),
});

export const rejoinMemberSchema = z.object({ activeFrom: isoDateTime });

const coordinate = (min: number, max: number) => z.number().min(min).max(max).nullable().optional();

export const createStopSchema = z.object({
  name: name(80),
  lat: coordinate(-90, 90),
  lng: coordinate(-180, 180),
  afterStopId: id.nullable().optional(),
  beforeStopId: id.nullable().optional(),
  arriveAt: isoDateTime.nullable().optional(),
  departAt: isoDateTime.nullable().optional(),
  stayMinutes: z
    .number()
    .int()
    .min(0)
    .max(60 * 24 * 90)
    .nullable()
    .optional(),
  notes: notes.optional(),
});

export const updateStopSchema = z.object({
  name: name(80).optional(),
  lat: coordinate(-90, 90),
  lng: coordinate(-180, 180),
  arriveAt: isoDateTime.nullable().optional(),
  departAt: isoDateTime.nullable().optional(),
  stayMinutes: z
    .number()
    .int()
    .min(0)
    .max(60 * 24 * 90)
    .nullable()
    .optional(),
  notes: notes.optional(),
  version: z.number().int().nonnegative(),
});

export const moveStopSchema = z.object({
  afterStopId: id.nullable(),
  beforeStopId: id.nullable(),
});

export const reorderStopsSchema = z.object({
  order: z.array(id).min(1).max(100),
});

export const upsertLegSchema = z.object({
  fromStopId: id,
  toStopId: id,
  mode: z.enum(TRAVEL_MODES),
  notes: notes.optional(),
});

const participantSchema = z.object({
  memberId: id,
  kind: z.enum(PARTICIPANT_KINDS),
  exactMinor: z.number().int().min(0).max(MAX_MINOR).nullable().optional(),
  weight: z.number().int().min(1).max(100).nullable().optional(),
});

const expenseFields = {
  title: name(80),
  amountMinor: z.number().int().positive('Amount must be more than zero').max(MAX_MINOR, 'Amount is too large'),
  category: z.enum(CATEGORIES),
  occurredAt: isoDateTime,
  paidByMemberId: id,
  splitType: z.enum(SPLIT_TYPES),
  scope: z.enum(SCOPES),
  isFixed: z.boolean().default(false),
  stopId: id.nullable().optional(),
  notes: notes.optional(),
  participants: z.array(participantSchema).max(200),
};

type ExpenseShape = {
  amountMinor: number;
  splitType: (typeof SPLIT_TYPES)[number];
  scope: (typeof SCOPES)[number];
  isFixed: boolean;
  participants: Array<z.infer<typeof participantSchema>>;
};

function checkExpense(expense: ExpenseShape, ctx: z.RefinementCtx): void {
  const ids = expense.participants.map((p) => p.memberId);
  if (new Set(ids).size !== ids.length) {
    ctx.addIssue({ code: 'custom', message: 'Each person can appear once in a split', path: ['participants'] });
  }
  const included = expense.participants.filter((p) => p.kind !== 'EXCLUDED');
  if (expense.splitType === 'EXACT') {
    const sum = included.reduce((total, p) => total + (p.exactMinor ?? 0), 0);
    if (sum !== expense.amountMinor) {
      ctx.addIssue({ code: 'custom', message: 'Exact amounts must add up to the total', path: ['participants'] });
    }
  }
  if ((expense.scope === 'CUSTOM' || expense.isFixed || expense.splitType === 'EXACT') && included.length === 0) {
    ctx.addIssue({ code: 'custom', message: 'Pick at least one person', path: ['participants'] });
  }
}

export const createExpenseSchema = z.object({ id: z.uuid().optional(), ...expenseFields }).superRefine(checkExpense);

export const updateExpenseSchema = z.object({ ...expenseFields, version: z.number().int().nonnegative() }).superRefine(checkExpense);

export const createTransferSchema = z
  .object({
    fromMemberId: id,
    toMemberId: id,
    amountMinor: z.number().int().positive().max(MAX_MINOR),
    method: z.enum(TRANSFER_METHODS).default('UPI'),
    paidAt: isoDateTime.optional(),
  })
  .refine((t) => t.fromMemberId !== t.toMemberId, { message: 'Pick two different people', path: ['toMemberId'] });

export type CreateTripInput = z.infer<typeof createTripSchema>;
export type UpdateTripInput = z.infer<typeof updateTripSchema>;
export type JoinTripInput = z.infer<typeof joinTripSchema>;
export type AddMemberInput = z.infer<typeof addMemberSchema>;
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;
export type CreateStopInput = z.infer<typeof createStopSchema>;
export type UpdateStopInput = z.infer<typeof updateStopSchema>;
export type MoveStopInput = z.infer<typeof moveStopSchema>;
export type ReorderStopsInput = z.infer<typeof reorderStopsSchema>;
export type UpsertLegInput = z.infer<typeof upsertLegSchema>;
export type CreateExpenseInput = z.input<typeof createExpenseSchema>;
export type UpdateExpenseInput = z.input<typeof updateExpenseSchema>;
export type CreateTransferInput = z.input<typeof createTransferSchema>;
export type SignupStartInput = z.input<typeof signupStartSchema>;
export type SignupVerifyInput = z.input<typeof signupVerifySchema>;
export type LoginInput = z.input<typeof loginSchema>;
export type OtpRequestInput = z.input<typeof otpRequestSchema>;
export type OtpLoginInput = z.input<typeof otpLoginSchema>;
export type GoogleAuthInput = z.input<typeof googleAuthSchema>;
export type GoogleSignupInput = z.input<typeof googleSignupSchema>;
export type ResetVerifyInput = z.input<typeof resetVerifySchema>;
export type ResetPasswordInput = z.input<typeof resetPasswordSchema>;
export type SendInvitationInput = z.input<typeof sendInvitationSchema>;
export type MarkNotificationsReadInput = z.input<typeof markNotificationsReadSchema>;
export type EmailInviteInput = z.input<typeof emailInviteSchema>;
