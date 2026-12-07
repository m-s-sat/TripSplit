import {
  API_ERROR_CODES,
  type AddMemberInput,
  type ApiErrorBody,
  type ApiErrorCode,
  type AuthResponse,
  type CreateExpenseInput,
  type CreateStopInput,
  type CreateTransferInput,
  type CreateTripInput,
  type DemoStartDto,
  type JoinPreviewDto,
  type JoinResultDto,
  type JoinTripInput,
  type MoveStopInput,
  type TripReport,
  type TripSnapshot,
  type TripSummaryDto,
  type UpdateExpenseInput,
  type UpdateMemberInput,
  type UpdateStopInput,
  type UpdateTripInput,
  type UpsertLegInput,
  type UserDto,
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

export class ApiClient {
  constructor(private readonly token: () => string | null) {}

  private async request<T>(method: Method, path: string, body?: object): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    const token = this.token();
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    let response: Response;
    try {
      response = await fetch(`${API_URL}/api${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch {
      throw new ApiError(0, 'INTERNAL', 'Cannot reach TripSplit right now. Check your connection and try again.');
    }
    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      if (isErrorBody(data)) throw new ApiError(response.status, data.error.code, data.error.message, data.error.fields ?? {});
      throw new ApiError(response.status, 'INTERNAL', 'Something went wrong on our side. Please try again.');
    }
    return data as T;
  }

  guest(name: string): Promise<AuthResponse> {
    return this.request('POST', '/auth/guest', { name });
  }

  me(): Promise<UserDto> {
    return this.request('GET', '/me');
  }

  updateMe(input: ProfileInput): Promise<UserDto> {
    return this.request('PATCH', '/me', input);
  }

  trips(): Promise<TripSummaryDto[]> {
    return this.request('GET', '/trips');
  }

  createTrip(input: CreateTripInput): Promise<TripSnapshot> {
    return this.request('POST', '/trips', input);
  }

  trip(tripId: string): Promise<TripSnapshot> {
    return this.request('GET', `/trips/${tripId}`);
  }

  updateTrip(tripId: string, input: UpdateTripInput): Promise<TripSnapshot> {
    return this.request('PATCH', `/trips/${tripId}`, input);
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
    return this.request('POST', `/join/${encodeURIComponent(code)}`, input);
  }

  addMember(tripId: string, input: AddMemberInput): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/members`, input);
  }

  updateMember(tripId: string, memberId: string, input: UpdateMemberInput): Promise<TripSnapshot> {
    return this.request('PATCH', `/trips/${tripId}/members/${memberId}`, input);
  }

  rejoinMember(tripId: string, memberId: string, activeFrom: string): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/members/${memberId}/rejoin`, { activeFrom });
  }

  addStop(tripId: string, input: CreateStopInput): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/stops`, input);
  }

  updateStop(tripId: string, stopId: string, input: UpdateStopInput): Promise<TripSnapshot> {
    return this.request('PATCH', `/trips/${tripId}/stops/${stopId}`, input);
  }

  moveStop(tripId: string, stopId: string, input: MoveStopInput): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/stops/${stopId}/move`, input);
  }

  removeStop(tripId: string, stopId: string): Promise<TripSnapshot> {
    return this.request('DELETE', `/trips/${tripId}/stops/${stopId}`);
  }

  reorderStops(tripId: string, order: string[]): Promise<TripSnapshot> {
    return this.request('PUT', `/trips/${tripId}/route/order`, { order });
  }

  setLeg(tripId: string, input: UpsertLegInput): Promise<TripSnapshot> {
    return this.request('PUT', `/trips/${tripId}/legs`, input);
  }

  createExpense(tripId: string, input: CreateExpenseInput): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/expenses`, input);
  }

  updateExpense(tripId: string, expenseId: string, input: UpdateExpenseInput): Promise<TripSnapshot> {
    return this.request('PATCH', `/trips/${tripId}/expenses/${expenseId}`, input);
  }

  deleteExpense(tripId: string, expenseId: string): Promise<TripSnapshot> {
    return this.request('DELETE', `/trips/${tripId}/expenses/${expenseId}`);
  }

  restoreExpense(tripId: string, expenseId: string): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/expenses/${expenseId}/restore`);
  }

  recordTransfer(tripId: string, input: CreateTransferInput): Promise<TripSnapshot> {
    return this.request('POST', `/trips/${tripId}/transfers`, input);
  }

  deleteTransfer(tripId: string, transferId: string): Promise<TripSnapshot> {
    return this.request('DELETE', `/trips/${tripId}/transfers/${transferId}`);
  }

  startDemo(): Promise<DemoStartDto> {
    return this.request('POST', '/demo/start');
  }
}
