import { afterEach, describe, expect, it, vi } from 'vitest';
import { CLIENT_HEADER, CLIENT_HEADER_VALUE } from '@tripsplit/shared';
import { ApiClient } from '@/lib/api';
import { API_URL } from '@/lib/config';
import { headersOf, jsonResponse, rejection, routeOf, stubFetch } from './http';

const session = {
  accessToken: 'access-1',
  expiresAt: '2026-12-10T10:15:00.000Z',
  mergedTrips: 0,
  user: { id: 'u1', name: 'Riya', upiId: null },
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ApiClient auth endpoints', () => {
  it('signs in with the refresh cookie and without a bearer token', async () => {
    const calls = stubFetch(() => jsonResponse(200, session));
    const client = new ApiClient(() => 'stale-token');
    await client.login({ identifier: 'riya', password: 'trip2026', guestToken: 'guest-1' });
    expect(routeOf(calls[0], API_URL)).toBe('POST /api/auth/login');
    expect(calls[0].init.credentials).toBe('include');
    expect(calls[0].init.body).toBe(JSON.stringify({ identifier: 'riya', password: 'trip2026', guestToken: 'guest-1' }));
    expect(headersOf(calls[0])).toEqual({
      Accept: 'application/json',
      'Content-Type': 'application/json',
      [CLIENT_HEADER]: CLIENT_HEADER_VALUE,
    });
  });

  it('starts sign up and requests codes without cookies or tokens', async () => {
    const sent = { email: 'riya@example.com', purpose: 'SIGNUP', expiresInSeconds: 600, resendInSeconds: 30 };
    const calls = stubFetch(() => jsonResponse(200, sent));
    const client = new ApiClient(() => 'stale-token');
    const input = { name: 'Riya', username: 'riya', email: 'riya@example.com', password: 'trip2026' };
    await client.signupStart(input);
    await client.requestOtp({ email: 'riya@example.com', purpose: 'LOGIN' });
    await client.verifyReset({ email: 'riya@example.com', code: '123456' });
    expect(calls.map((call) => routeOf(call, API_URL))).toEqual([
      'POST /api/auth/signup',
      'POST /api/auth/otp',
      'POST /api/auth/password/verify',
    ]);
    expect(calls[0].init.body).toBe(JSON.stringify(input));
    for (const call of calls) {
      expect(call.init.credentials).toBeUndefined();
      expect(headersOf(call)).toEqual({ Accept: 'application/json', 'Content-Type': 'application/json' });
    }
  });

  it('routes every cookie endpoint with credentials and the client header', async () => {
    const calls = stubFetch(() => jsonResponse(200, session));
    const client = new ApiClient(() => 'stale-token');
    const table: Array<[() => Promise<unknown>, string, unknown]> = [
      [
        () => client.signupVerify({ email: 'riya@example.com', code: '123456' }),
        'POST /api/auth/signup/verify',
        { email: 'riya@example.com', code: '123456' },
      ],
      [
        () => client.loginWithOtp({ email: 'riya@example.com', code: '123456' }),
        'POST /api/auth/otp/verify',
        { email: 'riya@example.com', code: '123456' },
      ],
      [() => client.google({ credential: 'google-credential-token' }), 'POST /api/auth/google', { credential: 'google-credential-token' }],
      [
        () => client.googleSignup({ signupToken: 'signup-token-0123456789', username: 'riya', name: 'Riya' }),
        'POST /api/auth/google/signup',
        { signupToken: 'signup-token-0123456789', username: 'riya', name: 'Riya' },
      ],
      [
        () => client.resetPassword({ resetToken: 'reset-token-0123456789', password: 'trip2027' }),
        'POST /api/auth/password/reset',
        { resetToken: 'reset-token-0123456789', password: 'trip2027' },
      ],
      [() => client.refresh(), 'POST /api/auth/refresh', undefined],
    ];
    for (const [run] of table) await run();
    expect(calls.map((call) => routeOf(call, API_URL))).toEqual(table.map(([, route]) => route));
    calls.forEach((call, index) => {
      const body = table[index][2];
      expect(call.init.body).toBe(body === undefined ? undefined : JSON.stringify(body));
      expect(call.init.credentials).toBe('include');
      expect(headersOf(call)[CLIENT_HEADER]).toBe(CLIENT_HEADER_VALUE);
      expect(headersOf(call).Authorization).toBeUndefined();
    });
  });

  it('logs out with both the cookie and the bearer token', async () => {
    const calls = stubFetch(() => new Response(null, { status: 204 }));
    await expect(new ApiClient(() => 'access-1').logout()).resolves.toBeNull();
    expect(routeOf(calls[0], API_URL)).toBe('POST /api/auth/logout');
    expect(calls[0].init.credentials).toBe('include');
    expect(calls[0].init.body).toBeUndefined();
    expect(headersOf(calls[0])).toEqual({
      Accept: 'application/json',
      Authorization: 'Bearer access-1',
      [CLIENT_HEADER]: CLIENT_HEADER_VALUE,
    });
  });

  it('builds query strings and forwards abort signals', async () => {
    const calls = stubFetch(() => jsonResponse(200, {}));
    const client = new ApiClient(() => 'access-1');
    const controller = new AbortController();
    await client.checkUsername('riya.k', controller.signal);
    await client.searchUsers('neha@example.com', 't1', controller.signal);
    await client.searchUsers('neha');
    expect(calls.map((call) => call.url.slice(API_URL.length))).toEqual([
      '/api/auth/username?username=riya.k',
      '/api/users/search?q=neha%40example.com&tripId=t1',
      '/api/users/search?q=neha',
    ]);
    expect(calls[0].init.signal).toBe(controller.signal);
    expect(headersOf(calls[0]).Authorization).toBeUndefined();
    expect(headersOf(calls[1]).Authorization).toBe('Bearer access-1');
  });

  it('rethrows aborts instead of reporting a network failure', async () => {
    const controller = new AbortController();
    controller.abort();
    const abort = new DOMException('Aborted', 'AbortError');
    vi.stubGlobal('fetch', async () => {
      throw abort;
    });
    await expect(new ApiClient(() => null).checkUsername('riya', controller.signal)).rejects.toBe(abort);
  });
});

describe('ApiClient token refresh', () => {
  const expired = () => jsonResponse(401, { error: { code: 'TOKEN_EXPIRED', message: 'Access token expired' } });

  function hooks(refreshed: boolean) {
    return { refresh: vi.fn(async () => refreshed), rejected: vi.fn() };
  }

  it('refreshes once and retries with the new token', async () => {
    let token = 'old-token';
    const responses = [expired(), jsonResponse(200, [])];
    const calls = stubFetch(() => responses.shift() ?? jsonResponse(500, null));
    const auth = hooks(true);
    auth.refresh.mockImplementation(async () => {
      token = 'new-token';
      return true;
    });
    await expect(new ApiClient(() => token, auth).trips()).resolves.toEqual([]);
    expect(auth.refresh).toHaveBeenCalledTimes(1);
    expect(auth.rejected).not.toHaveBeenCalled();
    expect(calls.map((call) => headersOf(call).Authorization)).toEqual(['Bearer old-token', 'Bearer new-token']);
  });

  it('reports an expired session when the refresh fails', async () => {
    const calls = stubFetch(expired);
    const auth = hooks(false);
    const error = await rejection(new ApiClient(() => 'old-token', auth).trips());
    expect(error.code).toBe('TOKEN_EXPIRED');
    expect(calls).toHaveLength(1);
    expect(auth.rejected).toHaveBeenCalledWith('TOKEN_EXPIRED');
  });

  it('reports a revoked session without trying to refresh', async () => {
    stubFetch(() => jsonResponse(401, { error: { code: 'SESSION_REVOKED', message: 'Signed in elsewhere' } }));
    const auth = hooks(true);
    const error = await rejection(new ApiClient(() => 'old-token', auth).me());
    expect(error.code).toBe('SESSION_REVOKED');
    expect(auth.refresh).not.toHaveBeenCalled();
    expect(auth.rejected).toHaveBeenCalledWith('SESSION_REVOKED');
  });

  it('leaves other 401 errors and the auth endpoints alone', async () => {
    stubFetch(() => jsonResponse(401, { error: { code: 'UNAUTHORIZED', message: 'Sign in first' } }));
    const auth = hooks(true);
    const client = new ApiClient(() => 'old-token', auth);
    await rejection(client.trips());
    stubFetch(expired);
    await rejection(client.login({ identifier: 'riya', password: 'wrong-pass1' }));
    await rejection(client.refresh());
    expect(auth.refresh).not.toHaveBeenCalled();
    expect(auth.rejected).not.toHaveBeenCalled();
  });

  it('does not retry twice when the retried request is also rejected', async () => {
    const calls = stubFetch(expired);
    const auth = hooks(true);
    const error = await rejection(new ApiClient(() => 'old-token', auth).trips());
    expect(error.code).toBe('TOKEN_EXPIRED');
    expect(calls).toHaveLength(2);
    expect(auth.refresh).toHaveBeenCalledTimes(1);
  });
});
