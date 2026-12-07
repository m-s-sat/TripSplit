import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import type { ApiErrorBody } from '@tripsplit/shared';
import { HttpError, ValidationError } from './errors';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function send(res: Response, status: number, body: ApiErrorBody): void {
  res.status(status).json(body);
}

function fromHttpError(error: HttpError): ApiErrorBody {
  return { error: { code: error.code, message: error.message, fields: error.fields } };
}

export function errorHandler(error: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (res.headersSent) return;
  if (error instanceof HttpError) {
    send(res, error.status, fromHttpError(error));
    return;
  }
  if (error instanceof z.ZodError) {
    send(res, 400, fromHttpError(ValidationError.fromZod(error)));
    return;
  }
  if (isRecord(error) && error.type === 'entity.parse.failed') {
    send(res, 400, { error: { code: 'BAD_REQUEST', message: 'The request body is not valid JSON' } });
    return;
  }
  if (isRecord(error) && error.type === 'entity.too.large') {
    send(res, 413, { error: { code: 'BAD_REQUEST', message: 'The request is too large' } });
    return;
  }
  console.error(error);
  send(res, 500, { error: { code: 'INTERNAL', message: 'Something went wrong on our side. Please try again.' } });
}

export function notFoundHandler(_req: Request, res: Response): void {
  send(res, 404, { error: { code: 'NOT_FOUND', message: 'No such endpoint' } });
}

export function rateLimitedBody(): ApiErrorBody {
  return { error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait a minute and try again.' } };
}
