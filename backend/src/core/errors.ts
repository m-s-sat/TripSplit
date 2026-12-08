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
  constructor(message: string) {
    super(400, 'BAD_REQUEST', message);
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
  constructor(message = 'Please sign in to continue') {
    super(401, 'UNAUTHORIZED', message);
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

export class ConflictError extends HttpError {
  constructor(message: string) {
    super(409, 'CONFLICT', message);
  }
}

export class TripLockedError extends HttpError {
  constructor() {
    super(423, 'LOCKED', 'This trip is closed. Reopen it to make changes.');
  }
}
