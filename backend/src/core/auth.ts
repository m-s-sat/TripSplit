import type { Request, RequestHandler } from 'express';
import type { AccessGate, AuthFailure } from '../services/access-gate';
import { SessionRevokedError, TokenExpiredError, UnauthorizedError } from './errors';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
      sessionVersion?: number | null;
      authError?: AuthFailure;
    }
  }
}

export function bearerToken(header: string | undefined): string | null {
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

export function authenticate(gate: AccessGate): RequestHandler {
  return async (req, _res, next) => {
    const token = bearerToken(req.headers.authorization);
    if (!token) {
      next();
      return;
    }
    const result = await gate.check(token);
    if (result.ok) {
      req.userId = result.userId;
      req.sessionVersion = result.version;
    } else {
      req.authError = result.error;
    }
    next();
  };
}

export function requireUser(req: Request): string {
  if (req.userId) return req.userId;
  if (req.authError === 'TOKEN_EXPIRED') throw new TokenExpiredError();
  if (req.authError === 'SESSION_REVOKED') throw new SessionRevokedError();
  throw new UnauthorizedError();
}
