import type { TokenService } from '../core/tokens';
import type { SessionVersions } from './session-versions';

export type AuthFailure = 'TOKEN_EXPIRED' | 'SESSION_REVOKED' | 'UNAUTHORIZED';

export type AccessResult = { ok: true; userId: string; version: number | null } | { ok: false; error: AuthFailure };

export class AccessGate {
  constructor(
    private readonly tokens: TokenService,
    private readonly versions: SessionVersions,
  ) {}

  async check(token: string): Promise<AccessResult> {
    const result = this.tokens.verify(token);
    switch (result.kind) {
      case 'access': {
        const state = await this.versions.state(result.userId, result.version);
        if (state === 'CURRENT') return { ok: true, userId: result.userId, version: result.version };
        return { ok: false, error: state === 'REPLACED' ? 'SESSION_REVOKED' : 'UNAUTHORIZED' };
      }
      case 'demo':
        return { ok: true, userId: result.userId, version: null };
      case 'expired':
        return { ok: false, error: 'TOKEN_EXPIRED' };
      default:
        return { ok: false, error: 'UNAUTHORIZED' };
    }
  }
}
