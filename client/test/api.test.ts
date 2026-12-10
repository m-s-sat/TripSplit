import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient, ApiError, errorMessage } from '@/lib/api';
import { API_URL } from '@/lib/config';
import { headersOf, jsonResponse, rejection, stubFetch } from './http';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ApiError', () => {
  it('carries status, code and field errors', () => {
    const error = new ApiError(422, 'VALIDATION', 'Check the form', { name: 'Required' });
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('ApiError');
    expect(error.status).toBe(422);
    expect(error.code).toBe('VALIDATION');
    expect(error.fields).toEqual({ name: 'Required' });
    expect(error.isConflict).toBe(false);
  });

  it('defaults fields to an empty object and detects conflicts', () => {
    const error = new ApiError(409, 'CONFLICT', 'Someone else edited this');
    expect(error.fields).toEqual({});
    expect(error.isConflict).toBe(true);
  });
});

describe('errorMessage', () => {
  it('uses the message of API errors and plain errors', () => {
    expect(errorMessage(new ApiError(404, 'NOT_FOUND', 'Trip not found'))).toBe('Trip not found');
    expect(errorMessage(new TypeError('boom'))).toBe('boom');
  });

  it('falls back to a generic message for unknown values', () => {
    const generic = 'Something went wrong. Please try again.';
    expect(errorMessage('oops')).toBe(generic);
    expect(errorMessage(null)).toBe(generic);
    expect(errorMessage({ message: 'not an error' })).toBe(generic);
  });
});

describe('ApiClient', () => {
  it('sends JSON bodies with the bearer token', async () => {
    const calls = stubFetch(() => jsonResponse(201, { trip: { id: 't1' } }));
    const client = new ApiClient(() => 'secret-token');
    const input = {
      name: 'Goa',
      originLabel: 'Mumbai',
      destinationLabel: 'Goa',
      startDate: '2026-12-12',
      endDate: '2026-12-17',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    };
    await client.createTrip(input);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(`${API_URL}/api/trips`);
    expect(calls[0].init.method).toBe('POST');
    expect(calls[0].init.body).toBe(JSON.stringify(input));
    expect(calls[0].init.credentials).toBeUndefined();
    expect(headersOf(calls[0])).toEqual({
      Accept: 'application/json',
      Authorization: 'Bearer secret-token',
      'Content-Type': 'application/json',
    });
  });

  it('omits the token and content type when there is no session or body', async () => {
    const calls = stubFetch(() => jsonResponse(200, []));
    const client = new ApiClient(() => null);
    await expect(client.trips()).resolves.toEqual([]);
    expect(calls[0].init.method).toBe('GET');
    expect(calls[0].init.body).toBeUndefined();
    expect(headersOf(calls[0])).toEqual({ Accept: 'application/json' });
  });

  it('URL encodes join codes', async () => {
    const calls = stubFetch(() => jsonResponse(200, {}));
    await new ApiClient(() => null).joinPreview('ab/c d?');
    expect(calls[0].url).toBe(`${API_URL}/api/join/ab%2Fc%20d%3F`);
  });

  it('uses the right verbs for mutations', async () => {
    const calls = stubFetch(() => jsonResponse(200, {}));
    const client = new ApiClient(() => 't');
    await client.deleteExpense('trip1', 'exp1');
    await client.reorderStops('trip1', ['s2', 's1']);
    await client.updateMe({ upiId: 'riya@okaxis' });
    expect(calls.map((c) => `${c.init.method} ${c.url.slice(API_URL.length)}`)).toEqual([
      'DELETE /api/trips/trip1/expenses/exp1',
      'PUT /api/trips/trip1/route/order',
      'PATCH /api/me',
    ]);
    expect(calls[1].init.body).toBe(JSON.stringify({ order: ['s2', 's1'] }));
  });

  it('routes every endpoint to the expected verb, path and body', async () => {
    const calls = stubFetch(() => jsonResponse(200, {}));
    const client = new ApiClient(() => 't');
    const tripInput = {
      name: 'Goa',
      originLabel: 'Mumbai',
      destinationLabel: 'Goa',
      startDate: '2026-12-12',
      endDate: '2026-12-17',
      timezone: 'Asia/Kolkata',
    };
    const expenseInput = {
      title: 'Dinner',
      amountMinor: 1200,
      category: 'FOOD' as const,
      occurredAt: '2026-12-12T15:00:00.000Z',
      paidByMemberId: 'm1',
      splitType: 'EQUAL' as const,
      scope: 'ALL' as const,
      participants: [],
    };
    const table: Array<[() => Promise<unknown>, string, unknown]> = [
      [() => client.me(), 'GET /api/me', undefined],
      [() => client.updateMe({ name: 'Riya' }), 'PATCH /api/me', { name: 'Riya' }],
      [() => client.tripHistory(), 'GET /api/me/trips', undefined],
      [
        () => client.sendInvitation('t1', { userId: 'u2', activeFrom: '2026-12-13T00:00:00.000Z' }),
        'POST /api/trips/t1/invitations',
        { userId: 'u2', activeFrom: '2026-12-13T00:00:00.000Z' },
      ],
      [() => client.cancelInvitation('t1', 'inv1'), 'DELETE /api/trips/t1/invitations/inv1', undefined],
      [() => client.myInvitations(), 'GET /api/invitations', undefined],
      [() => client.acceptInvitation('inv1'), 'POST /api/invitations/inv1/accept', undefined],
      [() => client.declineInvitation('inv1'), 'POST /api/invitations/inv1/decline', undefined],
      [() => client.notifications(), 'GET /api/notifications', undefined],
      [() => client.notifications('1765000000000.n9'), 'GET /api/notifications?cursor=1765000000000.n9', undefined],
      [() => client.unreadNotifications(), 'GET /api/notifications/unread', undefined],
      [() => client.markNotificationsRead({ ids: ['n1', 'n2'] }), 'POST /api/notifications/read', { ids: ['n1', 'n2'] }],
      [() => client.markAllNotificationsRead(), 'POST /api/notifications/read-all', undefined],
      [() => client.exitTrip('t1'), 'POST /api/trips/t1/exit', undefined],
      [() => client.inviteByEmail('t1', 'neha@example.com'), 'POST /api/trips/t1/invites/email', { email: 'neha@example.com' }],
      [() => client.deleteTrip('t1'), 'DELETE /api/trips/t1', undefined],
      [() => client.createTrip({ ...tripInput, currency: 'INR' }), 'POST /api/trips', { ...tripInput, currency: 'INR' }],
      [() => client.trip('t1'), 'GET /api/trips/t1', undefined],
      [() => client.updateTrip('t1', { ...tripInput, version: 3 }), 'PATCH /api/trips/t1', { ...tripInput, version: 3 }],
      [() => client.closeTrip('t1'), 'POST /api/trips/t1/close', undefined],
      [() => client.reopenTrip('t1'), 'POST /api/trips/t1/reopen', undefined],
      [() => client.report('t1'), 'GET /api/trips/t1/report', undefined],
      [
        () => client.join('AB12', { activeFrom: '2026-12-12T00:00:00.000Z' }),
        'POST /api/join/AB12',
        { activeFrom: '2026-12-12T00:00:00.000Z' },
      ],
      [
        () => client.addMember('t1', { displayName: 'Neha', activeFrom: '2026-12-13T00:00:00.000Z' }),
        'POST /api/trips/t1/members',
        { displayName: 'Neha', activeFrom: '2026-12-13T00:00:00.000Z' },
      ],
      [
        () => client.updateMember('t1', 'm2', { role: 'ADMIN', version: 2 }),
        'PATCH /api/trips/t1/members/m2',
        { role: 'ADMIN', version: 2 },
      ],
      [
        () => client.rejoinMember('t1', 'm2', '2026-12-15T00:00:00.000Z'),
        'POST /api/trips/t1/members/m2/rejoin',
        { activeFrom: '2026-12-15T00:00:00.000Z' },
      ],
      [() => client.addStop('t1', { name: 'Panjim' }), 'POST /api/trips/t1/stops', { name: 'Panjim' }],
      [
        () => client.updateStop('t1', 's1', { name: 'Calangute', version: 1 }),
        'PATCH /api/trips/t1/stops/s1',
        { name: 'Calangute', version: 1 },
      ],
      [
        () => client.moveStop('t1', 's1', { afterStopId: 's2', beforeStopId: null }),
        'POST /api/trips/t1/stops/s1/move',
        { afterStopId: 's2', beforeStopId: null },
      ],
      [() => client.removeStop('t1', 's1'), 'DELETE /api/trips/t1/stops/s1', undefined],
      [
        () => client.setLeg('t1', { fromStopId: 's1', toStopId: 's2', mode: 'TRAIN' }),
        'PUT /api/trips/t1/legs',
        { fromStopId: 's1', toStopId: 's2', mode: 'TRAIN' },
      ],
      [() => client.createExpense('t1', expenseInput), 'POST /api/trips/t1/expenses', expenseInput],
      [
        () => client.updateExpense('t1', 'e1', { ...expenseInput, version: 4 }),
        'PATCH /api/trips/t1/expenses/e1',
        { ...expenseInput, version: 4 },
      ],
      [() => client.restoreExpense('t1', 'e1'), 'POST /api/trips/t1/expenses/e1/restore', undefined],
      [
        () => client.recordTransfer('t1', { fromMemberId: 'm1', toMemberId: 'm2', amountMinor: 500 }),
        'POST /api/trips/t1/transfers',
        { fromMemberId: 'm1', toMemberId: 'm2', amountMinor: 500 },
      ],
      [() => client.deleteTransfer('t1', 'x1'), 'DELETE /api/trips/t1/transfers/x1', undefined],
      [() => client.startDemo(), 'POST /api/demo/start', undefined],
    ];
    for (const [run] of table) await run();
    expect(calls.map((c) => `${c.init.method} ${c.url.slice(API_URL.length)}`)).toEqual(table.map(([, route]) => route));
    calls.forEach((call, index) => {
      const body = table[index][2];
      expect(call.init.body).toBe(body === undefined ? undefined : JSON.stringify(body));
    });
  });

  it('turns a structured error body into an ApiError with fields', async () => {
    stubFetch(() =>
      jsonResponse(422, { error: { code: 'VALIDATION', message: 'Check the highlighted fields', fields: { name: 'Required' } } }),
    );
    const error = await rejection(
      new ApiClient(() => 't').createTrip({
        name: '',
        originLabel: 'Mumbai',
        destinationLabel: 'Goa',
        startDate: '2026-12-12',
        endDate: '2026-12-17',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
      }),
    );
    expect(error.status).toBe(422);
    expect(error.code).toBe('VALIDATION');
    expect(error.message).toBe('Check the highlighted fields');
    expect(error.fields).toEqual({ name: 'Required' });
  });

  it('defaults fields when the error body has none', async () => {
    stubFetch(() => jsonResponse(409, { error: { code: 'CONFLICT', message: 'Stale version' } }));
    const error = await rejection(new ApiClient(() => 't').trip('trip1'));
    expect(error.isConflict).toBe(true);
    expect(error.fields).toEqual({});
  });

  it('hides unrecognised error bodies behind a generic internal error', async () => {
    stubFetch(() => jsonResponse(500, { error: { code: 'TEAPOT', message: 'internal detail' } }));
    const error = await rejection(new ApiClient(() => 't').me());
    expect(error.status).toBe(500);
    expect(error.code).toBe('INTERNAL');
    expect(error.message).not.toContain('internal detail');
  });

  it('handles error responses that are not JSON', async () => {
    stubFetch(() => new Response('<html>Bad gateway</html>', { status: 502 }));
    const error = await rejection(new ApiClient(() => 't').me());
    expect(error.status).toBe(502);
    expect(error.code).toBe('INTERNAL');
  });

  it('reports network failures with status 0', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('fetch failed');
    });
    const error = await rejection(new ApiClient(() => 't').trips());
    expect(error.status).toBe(0);
    expect(error.message).toContain('Cannot reach TripSplit');
  });
});
