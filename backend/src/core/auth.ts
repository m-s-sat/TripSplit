import type { Request, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { UnauthorizedError } from './errors';

declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

export class TokenService {
  constructor(private readonly secret: string) {}

  sign(userId: string): string {
    return jwt.sign({}, this.secret, { subject: userId, expiresIn: '180d', algorithm: 'HS256' });
  }

  verify(token: string): string | null {
    try {
      const decoded = jwt.verify(token, this.secret, { algorithms: ['HS256'] });
      if (typeof decoded === 'string') return null;
      return typeof decoded.sub === 'string' && decoded.sub.length > 0 ? decoded.sub : null;
    } catch {
      return null;
    }
  }

  fromHeader(header: string | undefined): string | null {
    if (!header || !header.startsWith('Bearer ')) return null;
    return this.verify(header.slice(7).trim());
  }
}

export function authenticate(tokens: TokenService): RequestHandler {
  return (req, _res, next) => {
    const userId = tokens.fromHeader(req.headers.authorization);
    if (userId) req.userId = userId;
    next();
  };
}

export function requireUser(req: Request): string {
  if (!req.userId) throw new UnauthorizedError();
  return req.userId;
}
