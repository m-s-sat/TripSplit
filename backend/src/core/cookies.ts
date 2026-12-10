import type { CookieOptions, Request, Response } from 'express';
import { REFRESH_TOKEN_TTL_DAYS } from '@tripsplit/shared';
import type { CookieConfig } from '../config';

export const REFRESH_COOKIE = 'tripsplit_rt';
export const REFRESH_COOKIE_PATH = '/api/auth';

export function parseCookies(header: string | undefined): Map<string, string> {
  const cookies = new Map<string, string>();
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index <= 0) continue;
    const name = part.slice(0, index).trim();
    let value = part.slice(index + 1).trim();
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    if (!name || cookies.has(name)) continue;
    try {
      cookies.set(name, decodeURIComponent(value));
    } catch {
      cookies.set(name, value);
    }
  }
  return cookies;
}

export class RefreshCookie {
  constructor(private readonly config: CookieConfig) {}

  read(req: Request): string | null {
    const value = parseCookies(req.headers.cookie).get(REFRESH_COOKIE);
    return value && value.length > 0 && value.length <= 512 ? value : null;
  }

  write(res: Response, token: string): void {
    res.cookie(REFRESH_COOKIE, token, { ...this.options(), maxAge: REFRESH_TOKEN_TTL_DAYS * 24 * 3600 * 1000 });
  }

  clear(res: Response): void {
    res.clearCookie(REFRESH_COOKIE, this.options());
  }

  private options(): CookieOptions {
    const none = this.config.sameSite === 'none';
    const options: CookieOptions = {
      httpOnly: true,
      secure: this.config.secure || none,
      sameSite: this.config.sameSite,
      path: REFRESH_COOKIE_PATH,
    };
    if (this.config.domain) options.domain = this.config.domain;
    if (none) options.partitioned = true;
    return options;
  }
}
