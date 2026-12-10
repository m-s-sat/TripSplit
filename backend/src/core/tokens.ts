import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { ACCESS_TOKEN_TTL_SECONDS } from '@tripsplit/shared';
import { systemClock, type Clock } from '../infra/clock';

export type TokenCheck =
  | { kind: 'access'; userId: string; version: number }
  | { kind: 'demo'; userId: string }
  | { kind: 'legacy'; userId: string }
  | { kind: 'expired' }
  | { kind: 'invalid' };

export interface SignedAccess {
  token: string;
  expiresAt: string;
}

const claimsSchema = z.object({
  sub: z.string().min(1).max(64),
  typ: z.enum(['access', 'demo']).optional(),
  ver: z.number().int().nonnegative().optional(),
});

export class TokenService {
  constructor(
    private readonly secret: string,
    private readonly demoTtlHours = 48,
    private readonly clock: Clock = systemClock,
  ) {}

  signAccess(userId: string, version: number): SignedAccess {
    const issuedAt = this.seconds();
    const expires = issuedAt + ACCESS_TOKEN_TTL_SECONDS;
    const token = jwt.sign({ typ: 'access', ver: version, iat: issuedAt, exp: expires }, this.secret, {
      subject: userId,
      algorithm: 'HS256',
    });
    return { token, expiresAt: new Date(expires * 1000).toISOString() };
  }

  signDemo(userId: string): string {
    const issuedAt = this.seconds();
    const expires = issuedAt + Math.max(1, Math.round(this.demoTtlHours * 3600));
    return jwt.sign({ typ: 'demo', iat: issuedAt, exp: expires }, this.secret, { subject: userId, algorithm: 'HS256' });
  }

  verify(token: string): TokenCheck {
    let decoded: unknown;
    try {
      decoded = jwt.verify(token, this.secret, { algorithms: ['HS256'], clockTimestamp: this.seconds() });
    } catch (error) {
      return error instanceof jwt.TokenExpiredError ? { kind: 'expired' } : { kind: 'invalid' };
    }
    const claims = claimsSchema.safeParse(decoded);
    if (!claims.success) return { kind: 'invalid' };
    const { sub, typ, ver } = claims.data;
    if (typ === 'access') return ver === undefined ? { kind: 'invalid' } : { kind: 'access', userId: sub, version: ver };
    if (typ === 'demo') return { kind: 'demo', userId: sub };
    return { kind: 'legacy', userId: sub };
  }

  private seconds(): number {
    return Math.floor(this.clock() / 1000);
  }
}
