import {
  API_ERROR_CODES,
  CLIENT_HEADER,
  CLIENT_HEADER_VALUE,
  type AccountDto,
  type AddMemberInput,
  type ApiErrorBody,
  type ApiErrorCode,
  type CreateExpenseInput,
  type CreateStopInput,
  type CreateTransferInput,
  type CreateTripInput,
  type DemoStartDto,
  type EmailInviteDto,
  type GoogleAuthInput,
  type GoogleAuthResult,
  type GoogleSignupInput,
  type InvitationDto,
  type JoinPreviewDto,
  type JoinResultDto,
  type JoinTripInput,
  type LoginInput,
  type MarkNotificationsReadInput,
  type MoveStopInput,
  type NotificationPageDto,
  type OtpLoginInput,
  type OtpRequestInput,
  type OtpSentDto,
  type PasswordResetTicketDto,
  type ResetPasswordInput,
  type ResetVerifyInput,
  type SendInvitationInput,
  type SessionDto,
  type SignupStartInput,
  type SignupVerifyInput,
  type TripDeleteResultDto,
  type TripHistoryDto,
  type TripReport,
  type TripSnapshot,
  type TripSummaryDto,
  type UnreadCountDto,
  type UpdateExpenseInput,
  type UpdateMemberInput,
  type UpdateStopInput,
  type UpdateTripInput,
  type UpsertLegInput,
  type UsernameCheckDto,
  type UserSearchDto,
} from '@tripsplit/shared';
import { API_URL } from './config';

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly fields: Record<string, string>;

  constructor(status: number, code: ApiErrorCode, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }

  get isConflict(): boolean {
    return this.code === 'CONFLICT';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isErrorCode(value: unknown): value is ApiErrorCode {
  return typeof value === 'string' && API_ERROR_CODES.some((code) => code === value);
}

function isErrorBody(value: unknown): value is ApiErrorBody {
  if (!isRecord(value) || !isRecord(value.error)) return false;
  return isErrorCode(value.error.code) && typeof value.error.message === 'string';
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Please try again.';
}

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface ProfileInput {
  name?: string;
  upiId?: string;
}

export interface AuthHooks {
  refresh: () => Promise<boolean>;
  rejected: (code: ApiErrorCode) => void;
}

interface RequestOptions {
  body?: object;
  signal?: AbortSignal;
  cookie?: boolean;
  bearer?: boolean;
  retry?: boolean;
}

const NO_HOOKS: AuthHooks = { refresh: () => Promise.resolve(false), rejected: () => undefined };

function query(params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined) search.set(key, value);
  const text = search.toString();
  return text ? `?${text}` : '';
}

export class ApiClient {
  constructor(
    private readonly token: () => string | null,
    private readonly hooks: AuthHooks = NO_HOOKS,
  ) {}

  private async request<T>(method: Method, path: string, options: RequestOptions = {}): Promise<T> {
    try {
      return await this.send<T>(method, path, options);
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401 || options.retry === false) throw error;
      if (error.code === 'TOKEN_EXPIRED' && (await this.hooks.refresh())) return this.send<T>(method, path, options);
      if (error.code === 'TOKEN_EXPIRED' || error.code === 'SESSION_REVOKED') this.hooks.rejected(error.code);
      throw error;
    }
  }

  private async send<T>(method: Method, path: string, options: RequestOptions): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    const token = options.bearer === false ? null : this.token();
    if (token) headers.Authorization = `Bearer ${token}`;
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (options.cookie) headers[CLIENT_HEADER] = CLIENT_HEADER_VALUE;
    const init: RequestInit = { method, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body) };
    if (options.cookie) init.credentials = 'include';
    if (options.signal) init.signal = options.signal;
    let response: Response;
    try {
      response = await fetch(`${API_URL}/api${path}`, init);
    } catch (error) {
      if (options.signal?.aborted) throw error;
      throw new ApiError(0, 'INTERNAL', 'Cannot reach TripSplit right now. Check your connection and try again.');
    }
    const data: unknown = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) {
      if (isErrorBody(data)) throw new ApiError(response.status, data.error.code, data.error.message, data.error.fields ?? {});
      throw new ApiError(response.status, 'INTERNAL', 'Something went wrong on our side. Please try again.');
    }
    return data as T;
  }

  checkUsername(username: string, signal?: AbortSignal): Promise<UsernameCheckDto> {
    return this.request('GET', `/auth/username${query({ username })}`, { signal, bearer: false, retry: false });
  }

  signupStart(input: SignupStartInput): Promise<OtpSentDto> {
    return this.request('POST', '/auth/signup', { body: input, bearer: false, retry: false });
  }

  signupVerify(input: SignupVerifyInput): Promise<SessionDto> {
    return this.request('POST', '/auth/signup/verify', { body: input, cookie: true, bearer: false, retry: false });
  }

  login(input: LoginInput): Promise<SessionDto> {
    return this.request('POST', '/auth/login', { body: input, cookie: true, bearer: false, retry: false });
  }

  requestOtp(input: OtpRequestInput): Promise<OtpSentDto> {
    return this.request('POST', '/auth/otp', { body: input, bearer: false, retry: false });
  }

  loginWithOtp(input: OtpLoginInput): Promise<SessionDto> {
    return this.request('POST', '/auth/otp/verify', { body: input, cookie: true, bearer: false, retry: false });
  }

  google(input: GoogleAuthInput): Promise<GoogleAuthResult> {
    return this.request('POST', '/auth/google', { body: input, cookie: true, bearer: false, retry: false });
  }

  googleSignup(input: GoogleSignupInput): Promise<SessionDto> {
    return this.request('POST', '/auth/google/signup', { body: input, cookie: true, bearer: false, retry: false });
  }

  verifyReset(input: ResetVerifyInput): Promise<PasswordResetTicketDto> {
    return this.request('POST', '/auth/password/verify', { body: input, bearer: false, retry: false });
  }

  resetPassword(input: ResetPasswordInput): Promise<SessionDto> {
    return this.request('POST', '/auth/password/reset', { body: input, cookie: true, bearer: false, retry: false });
  }

  refresh(): Promise<SessionDto> {
    return this.request('POST', '/auth/refresh', { cookie: true, bearer: false, retry: false });
  }

  logout(): Promise<null> {
    return this.request('POST', '/auth/logout', { cookie: true, retry: false });
  }

  me(): Promise<AccountDto> {
    return this.request('GET', '/me');
  }

  updateMe(input: ProfileInput): Promise<AccountDto> {
    return this.request('PATCH', '/me', { body: input });
  }

  tripHistory(): Promise<TripHistoryDto[]> {
    return this.request('GET', '/me/trips');
  }

  searchUsers(q: string, tripId?: string, signal?: AbortSignal): Promise<UserSearchDto> {
    return this.request('GET', `/users/search${query({ q, tripId })}`, { signal });
  }

  trips(): Promise<TripSummaryDto[]> {
    return this.request('GET', '/trips');
  }

  createTrip(input: CreateTripInput): Promise<TripSnapshot> {
    return this.request('POST', '/trips', { body: input });
  }

  trip(tripId: string): Promise<TripSnapshot> {
    return this.request('GET', `/trips/${tripId}`);
  }

  updateTrip(tripId: string, input: UpdateTripInput): Promise<TripSnapshot> {
    return this.request('PATCH', `/trips/${tripId}`, { body: input });
  }

  closeTrip(tripId: string): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/close`);
  }

  reopenTrip(tripId: string): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/reopen`);
  }

  report(tripId: string): Promise<TripReport> {
    return this.request('GET', `/trips/${tripId}/report`);
  }

  joinPreview(code: string): Promise<JoinPreviewDto> {
    return this.request('GET', `/join/${encodeURIComponent(code)}`);
  }

  join(code: string, input: JoinTripInput): Promise<JoinResultDto> {
    return this.request('POST', `/join/${encodeURIComponent(code)}`, { body: input });
  }

  addMember(tripId: string, input: AddMemberInput): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/members`, { body: input });
  }

  updateMember(tripId: string, memberId: string, input: UpdateMemberInput): Promise<TripSnapshot> {
    return this.request('PATCH', `/trips/${tripId}/members/${memberId}`, { body: input });
  }

  rejoinMember(tripId: string, memberId: string, activeFrom: string): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/members/${memberId}/rejoin`, { body: { activeFrom } });
  }

  addStop(tripId: string, input: CreateStopInput): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/stops`, { body: input });
  }

  updateStop(tripId: string, stopId: string, input: UpdateStopInput): Promise<TripSnapshot> {
    return this.request('PATCH', `/trips/${tripId}/stops/${stopId}`, { body: input });
  }

  moveStop(tripId: string, stopId: string, input: MoveStopInput): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/stops/${stopId}/move`, { body: input });
  }

  removeStop(tripId: string, stopId: string): Promise<TripSnapshot> {
    return this.request('DELETE', `/trips/${tripId}/stops/${stopId}`);
  }

  reorderStops(tripId: string, order: string[]): Promise<TripSnapshot> {
    return this.request('PUT', `/trips/${tripId}/route/order`, { body: { order } });
  }

  setLeg(tripId: string, input: UpsertLegInput): Promise<TripSnapshot> {
    return this.request('PUT', `/trips/${tripId}/legs`, { body: input });
  }

  createExpense(tripId: string, input: CreateExpenseInput): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/expenses`, { body: input });
  }

  updateExpense(tripId: string, expenseId: string, input: UpdateExpenseInput): Promise<TripSnapshot> {
    return this.request('PATCH', `/trips/${tripId}/expenses/${expenseId}`, { body: input });
  }

  deleteExpense(tripId: string, expenseId: string): Promise<TripSnapshot> {
    return this.request('DELETE', `/trips/${tripId}/expenses/${expenseId}`);
  }

  restoreExpense(tripId: string, expenseId: string): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/expenses/${expenseId}/restore`);
  }

  recordTransfer(tripId: string, input: CreateTransferInput): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/transfers`, { body: input });
  }

  deleteTransfer(tripId: string, transferId: string): Promise<TripSnapshot> {
    return this.request('DELETE', `/trips/${tripId}/transfers/${transferId}`);
  }

  sendInvitation(tripId: string, input: SendInvitationInput): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/invitations`, { body: input });
  }

  cancelInvitation(tripId: string, invitationId: string): Promise<TripSnapshot> {
    return this.request('DELETE', `/trips/${tripId}/invitations/${invitationId}`);
  }

  myInvitations(): Promise<InvitationDto[]> {
    return this.request('GET', '/invitations');
  }

  acceptInvitation(invitationId: string): Promise<JoinResultDto> {
    return this.request('POST', `/invitations/${invitationId}/accept`);
  }

  declineInvitation(invitationId: string): Promise<InvitationDto> {
    return this.request('POST', `/invitations/${invitationId}/decline`);
  }

  notifications(cursor?: string): Promise<NotificationPageDto> {
    return this.request('GET', `/notifications${query({ cursor })}`);
  }

  unreadNotifications(): Promise<UnreadCountDto> {
    return this.request('GET', '/notifications/unread');
  }

  markNotificationsRead(input: MarkNotificationsReadInput): Promise<UnreadCountDto> {
    return this.request('POST', '/notifications/read', { body: input });
  }

  markAllNotificationsRead(): Promise<UnreadCountDto> {
    return this.request('POST', '/notifications/read-all');
  }

  exitTrip(tripId: string): Promise<TripDeleteResultDto> {
    return this.request('POST', `/trips/${tripId}/exit`);
  }

  inviteByEmail(tripId: string, email: string): Promise<EmailInviteDto> {
    return this.request('POST', `/trips/${tripId}/invites/email`, { body: { email } });
  }

  deleteTrip(tripId: string): Promise<TripDeleteResultDto> {
    return this.request('DELETE', `/trips/${tripId}`);
  }

  startDemo(): Promise<DemoStartDto> {
    return this.request('POST', '/demo/start');
  }
}
