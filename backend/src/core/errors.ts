import type { z } from 'zod';
import type { ApiErrorCode } from '@tripsplit/shared';

export class HttpError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly fields: Record<string, string> | undefined;

  constructor(status: number, code: ApiErrorCode, message: string, fields?: Record<string, string>) {
    super(message);
    this.name = new.target.name;
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export class BadRequestError extends HttpError {
  constructor(message: string, fields?: Record<string, string>) {
    super(400, 'BAD_REQUEST', message, fields);
  }
}

export class ValidationError extends HttpError {
  constructor(message: string, fields: Record<string, string>) {
    super(400, 'VALIDATION', message, fields);
  }

  static fromZod(error: z.ZodError): ValidationError {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) {
      const key = issue.path.map(String).join('.') || 'form';
      if (!(key in fields)) fields[key] = issue.message;
    }
    return new ValidationError(error.issues[0]?.message ?? 'Invalid request', fields);
  }
}

export class UnauthorizedError extends HttpError {
  constructor(message = 'Please sign in to continue', fields?: Record<string, string>) {
    super(401, 'UNAUTHORIZED', message, fields);
  }
}

export class TokenExpiredError extends HttpError {
  constructor() {
    super(401, 'TOKEN_EXPIRED', 'Your session needs a refresh');
  }
}

export class SessionRevokedError extends HttpError {
  constructor() {
    super(401, 'SESSION_REVOKED', 'You signed in on another device');
  }
}

export class ForbiddenError extends HttpError {
  constructor(message: string) {
    super(403, 'FORBIDDEN', message);
  }
}

export class NotFoundError extends HttpError {
  constructor(message: string) {
    super(404, 'NOT_FOUND', message);
  }
}

export class AccountNotFoundError extends HttpError {
  constructor() {
    super(404, 'ACCOUNT_NOT_FOUND', 'No account found for that username or email');
  }
}

export class ConflictError extends HttpError {
  constructor(message: string, fields?: Record<string, string>) {
    super(409, 'CONFLICT', message, fields);
  }
}

export class TripLockedError extends HttpError {
  constructor() {
    super(423, 'LOCKED', 'This trip is closed. Reopen it to make changes.');
  }
}

export class TooManyRequestsError extends HttpError {
  constructor(message: string) {
    super(429, 'RATE_LIMITED', message);
  }
}

export class EmailUnavailableError extends HttpError {
  constructor() {
    super(503, 'EMAIL_UNAVAILABLE', 'Email is not set up on this server yet');
  }
}

export class ServiceUnavailableError extends HttpError {
  constructor(message: string) {
    super(503, 'INTERNAL', message);
  }
}
