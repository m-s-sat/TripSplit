import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type {
  AccountDto,
  ApiErrorBody,
  DemoStartDto,
  JoinPreviewDto,
  JoinResultDto,
  TripReport,
  TripSnapshot,
  TripSummaryDto,
} from '@tripsplit/shared';
import { NOINDEX } from '../src/core/robots';
import { stops } from '../src/db/schema';
import { account, at, client, dayStart, setup, tripInput, type TestContext } from './helpers';

let ctx: TestContext;

beforeAll(async () => {
  ctx = await setup();
});

afterAll(async () => {
  await ctx.database.close();
});

interface Party {
  admin: ReturnType<typeof client>;
  late: ReturnType<typeof client>;
  snapshot: TripSnapshot;
  adminId: string;
  lateId: string;
}

async function createParty(): Promise<Party> {
  const aman = await account(ctx, 'Aman');
  const neha = await account(ctx, 'Neha');
  const admin = client(ctx.app, aman.token);
  const late = client(ctx.app, neha.token);
  const created = await admin.post('/api/trips', tripInput());
  expect(created.status).toBe(201);
  const trip: TripSnapshot = created.body;
  const joined = await late.post(`/api/join/${trip.trip.joinCode.toLowerCase()}`, { activeFrom: dayStart(4) });
  expect(joined.status).toBe(201);
  const join: JoinResultDto = joined.body;
  const snap = await admin.get(`/api/trips/${trip.trip.id}`);
  const snapshot: TripSnapshot = snap.body;
  return { admin, late, snapshot, adminId: trip.me.memberId, lateId: join.memberId };
}

function versionOf(snapshot: TripSnapshot, memberId: string): number {
  const found = snapshot.members.find((m) => m.id === memberId);
  if (!found) throw new Error(`member ${memberId} missing`);
  return found.version;
}

function equalExpense(paidBy: string, amountMinor: number, occurredAt: string, extra: object = {}) {
  return {
    title: 'Dinner',
    amountMinor,
    category: 'FOOD',
    occurredAt,
    paidByMemberId: paidBy,
    splitType: 'EQUAL',
    scope: 'ALL',
    participants: [],
    ...extra,
  };
}

describe('auth', () => {
  it('creates an account and reads it back', async () => {
    const { token, user, username } = await account(ctx, 'Riya');
    const me = await client(ctx.app, token).get('/api/me');
    expect(me.status).toBe(200);
    const body: AccountDto = me.body;
    expect(body).toEqual(user);
    expect(body.username).toBe(username);
    expect(body.hasPassword).toBe(true);
  });

  it('rejects missing and bad tokens', async () => {
    expect((await client(ctx.app).get('/api/me')).status).toBe(401);
    expect((await client(ctx.app, 'nope').get('/api/me')).status).toBe(401);
  });

  it('no longer hands out guest sessions', async () => {
    expect((await client(ctx.app).post('/api/auth/guest', { name: 'Riya' })).status).toBe(404);
  });

  it('returns field errors', async () => {
    const res = await client(ctx.app).post('/api/auth/signup', {
      name: '  ',
      username: 'ok_name',
      email: 'a@b.co',
      password: 'trips4ever',
    });
    expect(res.status).toBe(400);
    const body: ApiErrorBody = res.body;
    expect(body.error.code).toBe('VALIDATION');
    expect(body.error.fields?.name).toBeTruthy();
  });

  it('stores a UPI id', async () => {
    const { token } = await account(ctx, 'Karan');
    const res = await client(ctx.app, token).patch('/api/me', { upiId: 'karan@okaxis' });
    expect(res.status).toBe(200);
    const bad = await client(ctx.app, token).patch('/api/me', { upiId: 'not a upi' });
    expect(bad.status).toBe(400);
  });
});

describe('trips and joining', () => {
  it('creates a trip with pinned start and end', async () => {
    const { snapshot, adminId } = await createParty();
    expect(snapshot.me.memberId).toBe(adminId);
    expect(snapshot.stops.map((s) => s.pinned)).toEqual(['ORIGIN', 'DESTINATION']);
    expect(snapshot.members).toHaveLength(2);
    expect(snapshot.members[0].role).toBe('ADMIN');
    expect(snapshot.members[1].periods[0].activeFrom).toBe(dayStart(4));
  });

  it('shows a public preview and is idempotent on rejoin', async () => {
    const { snapshot, late, lateId } = await createParty();
    const preview = await client(ctx.app).get(`/api/join/${snapshot.trip.joinCode}`);
    expect(preview.status).toBe(200);
    const body: JoinPreviewDto = preview.body;
    expect(body.members.map((m) => m.displayName)).toEqual(['Aman', 'Neha']);
    expect(body.memberId).toBeNull();
    const again = await late.post(`/api/join/${snapshot.trip.joinCode}`, { activeFrom: dayStart(1) });
    expect(again.status).toBe(200);
    const result: JoinResultDto = again.body;
    expect(result.memberId).toBe(lateId);
  });

  it('lists my trips with my balance', async () => {
    const { admin, snapshot, adminId } = await createParty();
    await admin.post(`/api/trips/${snapshot.trip.id}/expenses`, equalExpense(adminId, 100000, at(5)));
    const res = await admin.get('/api/trips');
    const list: TripSummaryDto[] = res.body;
    const mine = list.find((t) => t.id === snapshot.trip.id);
    expect(mine?.totalMinor).toBe(100000);
    expect(mine?.myNet).toBe(50000);
  });

  it('blocks outsiders and unknown trips', async () => {
    const { snapshot } = await createParty();
    const stranger = await account(ctx, 'Stranger');
    expect((await client(ctx.app, stranger.token).get(`/api/trips/${snapshot.trip.id}`)).status).toBe(403);
    expect((await client(ctx.app, stranger.token).get(`/api/trips/${randomUUID()}`)).status).toBe(404);
    expect((await client(ctx.app).get('/api/join/ZZZZZZ')).status).toBe(404);
  });

  it('detects stale trip edits', async () => {
    const { admin, snapshot } = await createParty();
    const body = { ...tripInput('Renamed'), version: snapshot.trip.version };
    expect((await admin.patch(`/api/trips/${snapshot.trip.id}`, body)).status).toBe(200);
    const stale = await admin.patch(`/api/trips/${snapshot.trip.id}`, { ...body, name: 'Again' });
    expect(stale.status).toBe(409);
  });

  it('moves members that started with the trip when the start date changes', async () => {
    const { admin, snapshot } = await createParty();
    const res = await admin.patch(`/api/trips/${snapshot.trip.id}`, {
      ...tripInput(),
      startDate: '2026-12-11',
      version: snapshot.trip.version,
    });
    const next: TripSnapshot = res.body;
    expect(next.members[0].periods[0].activeFrom).toBe(dayStart(0));
    expect(next.members[1].periods[0].activeFrom).toBe(dayStart(4));
    expect(next.members[0].version).toBe(snapshot.members[0].version + 1);
    expect(next.members[1].version).toBe(snapshot.members[1].version);
  });

  it('lets someone claim a placeholder added by the group', async () => {
    const { admin, snapshot } = await createParty();
    const added = await admin.post(`/api/trips/${snapshot.trip.id}/members`, { displayName: 'Dev', activeFrom: dayStart(1) });
    expect(added.status).toBe(201);
    const withDev: TripSnapshot = added.body;
    const dev = withDev.members.find((m) => m.displayName === 'Dev');
    expect(dev?.userId).toBeNull();
    const devUser = await account(ctx, 'Devansh');
    const claim = await client(ctx.app, devUser.token).post(`/api/join/${snapshot.trip.joinCode}`, {
      activeFrom: dayStart(1),
      claimMemberId: dev?.id,
    });
    expect(claim.status).toBe(201);
    const second = await account(ctx, 'Impostor');
    const again = await client(ctx.app, second.token).post(`/api/join/${snapshot.trip.joinCode}`, {
      activeFrom: dayStart(1),
      claimMemberId: dev?.id,
    });
    expect(again.status).toBe(409);
  });
});

describe('expenses', () => {
  it('does not charge a late joiner for earlier expenses', async () => {
    const { admin, snapshot, adminId, lateId } = await createParty();
    const early = await admin.post(`/api/trips/${snapshot.trip.id}/expenses`, equalExpense(adminId, 240000, at(2)));
    expect(early.status).toBe(201);
    const later = await admin.post(`/api/trips/${snapshot.trip.id}/expenses`, equalExpense(adminId, 100001, at(4, '20:00')));
    const final: TripSnapshot = later.body;
    const [day4, day2] = final.expenses;
    expect(day2.shares).toEqual({ [adminId]: 240000 });
    expect(Object.values(day4.shares).sort()).toEqual([50000, 50001]);
    expect(final.ledger[lateId].net).toBe(-day4.shares[lateId]);
    expect(final.plan).toEqual([{ fromMemberId: lateId, toMemberId: adminId, amountMinor: day4.shares[lateId] }]);
  });

  it('is idempotent when the client retries with the same id', async () => {
    const { admin, snapshot, adminId } = await createParty();
    const body = { ...equalExpense(adminId, 5000, at(5)), id: randomUUID() };
    expect((await admin.post(`/api/trips/${snapshot.trip.id}/expenses`, body)).status).toBe(201);
    const retry = await admin.post(`/api/trips/${snapshot.trip.id}/expenses`, body);
    expect(retry.status).toBe(200);
    const after: TripSnapshot = retry.body;
    expect(after.expenses).toHaveLength(1);
  });

  it('rejects stale edits and supports delete with undo', async () => {
    const { admin, late, snapshot, adminId } = await createParty();
    const created = await admin.post(`/api/trips/${snapshot.trip.id}/expenses`, equalExpense(adminId, 5000, at(5)));
    const expense = (created.body as TripSnapshot).expenses[0];
    const url = `/api/trips/${snapshot.trip.id}/expenses/${expense.id}`;
    const edit = { ...equalExpense(adminId, 6000, at(5)), version: expense.version };
    expect((await late.patch(url, edit)).status).toBe(200);
    const stale = await admin.patch(url, { ...edit, amountMinor: 7000 });
    expect(stale.status).toBe(409);
    expect((stale.body as ApiErrorBody).error.code).toBe('CONFLICT');
    expect((await admin.delete(url)).status).toBe(200);
    expect((await admin.delete(url)).status).toBe(404);
    const restored = await admin.post(`${url}/restore`);
    expect((restored.body as TripSnapshot).expenses[0].amountMinor).toBe(6000);
  });

  it('validates exact splits and unknown people', async () => {
    const { admin, snapshot, adminId, lateId } = await createParty();
    const url = `/api/trips/${snapshot.trip.id}/expenses`;
    const exact = equalExpense(adminId, 1000, at(5), {
      splitType: 'EXACT',
      scope: 'CUSTOM',
      participants: [
        { memberId: adminId, kind: 'SELECTED', exactMinor: 400 },
        { memberId: lateId, kind: 'SELECTED', exactMinor: 500 },
      ],
    });
    expect((await admin.post(url, exact)).status).toBe(400);
    const stranger = equalExpense(randomUUID(), 1000, at(5));
    expect((await admin.post(url, stranger)).status).toBe(400);
  });

  it('flags an exact split that charges someone before they joined', async () => {
    const { admin, snapshot, adminId, lateId } = await createParty();
    const res = await admin.post(
      `/api/trips/${snapshot.trip.id}/expenses`,
      equalExpense(adminId, 1000, at(2), {
        splitType: 'EXACT',
        scope: 'CUSTOM',
        participants: [
          { memberId: adminId, kind: 'SELECTED', exactMinor: 500 },
          { memberId: lateId, kind: 'SELECTED', exactMinor: 500 },
        ],
      }),
    );
    const body: TripSnapshot = res.body;
    expect(body.expenses[0].needsReview).toBe(true);
  });

  it('records payments and reaches settled', async () => {
    const { admin, late, snapshot, adminId, lateId } = await createParty();
    const after = await admin.post(`/api/trips/${snapshot.trip.id}/expenses`, equalExpense(adminId, 90000, at(5)));
    const plan = (after.body as TripSnapshot).plan;
    expect(plan).toEqual([{ fromMemberId: lateId, toMemberId: adminId, amountMinor: 45000 }]);
    const paid = await late.post(`/api/trips/${snapshot.trip.id}/transfers`, {
      fromMemberId: lateId,
      toMemberId: adminId,
      amountMinor: 45000,
      method: 'UPI',
    });
    expect(paid.status).toBe(201);
    const settled: TripSnapshot = paid.body;
    expect(settled.settled).toBe(true);
    expect(settled.activity[0].message).toContain('paid Aman');
  });
});

describe('including someone outside their dates', () => {
  const forcedIn = (paidBy: string, memberId: string) =>
    equalExpense(paidBy, 3000, at(2), { participants: [{ memberId, kind: 'FORCED_IN' }] });

  it('only lets an admin include someone anyway', async () => {
    const { admin, late, snapshot, adminId, lateId } = await createParty();
    const url = `/api/trips/${snapshot.trip.id}/expenses`;
    const denied = await late.post(url, forcedIn(lateId, lateId));
    expect(denied.status).toBe(403);
    const error: ApiErrorBody = denied.body;
    expect(error.error.code).toBe('FORBIDDEN');
    expect(error.error.message).toBe('Only a trip admin can include someone outside their dates');
    const allowed = await admin.post(url, forcedIn(adminId, lateId));
    expect(allowed.status).toBe(201);
    const body: TripSnapshot = allowed.body;
    expect(body.expenses).toHaveLength(1);
    expect(body.expenses[0].shares).toEqual({ [adminId]: 1500, [lateId]: 1500 });
  });

  it('lets a member edit an expense that keeps an admin forced person as is', async () => {
    const { admin, late, snapshot, adminId, lateId } = await createParty();
    const created = await admin.post(`/api/trips/${snapshot.trip.id}/expenses`, forcedIn(adminId, lateId));
    const expense = (created.body as TripSnapshot).expenses[0];
    const res = await late.patch(`/api/trips/${snapshot.trip.id}/expenses/${expense.id}`, {
      ...forcedIn(adminId, lateId),
      title: 'Beach dinner',
      amountMinor: 4000,
      version: expense.version,
    });
    expect(res.status).toBe(200);
    const updated = (res.body as TripSnapshot).expenses[0];
    expect(updated.title).toBe('Beach dinner');
    expect(updated.participants).toEqual([{ memberId: lateId, kind: 'FORCED_IN', exactMinor: null, weight: null }]);
    expect(updated.shares).toEqual({ [adminId]: 2000, [lateId]: 2000 });
  });

  it('stops a member from adding someone anyway on edit', async () => {
    const { admin, late, snapshot, adminId, lateId } = await createParty();
    const created = await admin.post(`/api/trips/${snapshot.trip.id}/expenses`, equalExpense(adminId, 3000, at(2)));
    const expense = (created.body as TripSnapshot).expenses[0];
    const res = await late.patch(`/api/trips/${snapshot.trip.id}/expenses/${expense.id}`, {
      ...forcedIn(adminId, lateId),
      version: expense.version,
    });
    expect(res.status).toBe(403);
    expect((res.body as ApiErrorBody).error.code).toBe('FORBIDDEN');
    const after: TripSnapshot = (await admin.get(`/api/trips/${snapshot.trip.id}`)).body;
    expect(after.expenses[0].version).toBe(expense.version);
    expect(after.expenses[0].participants).toEqual([]);
  });
});

describe('members coming and going', () => {
  it('stops charging someone after they leave and again after they rejoin', async () => {
    const { admin, snapshot, adminId, lateId } = await createParty();
    const url = `/api/trips/${snapshot.trip.id}/members/${lateId}`;
    const left = await admin.patch(url, { activeUntil: dayStart(5), version: versionOf(snapshot, lateId) });
    expect(left.status).toBe(200);
    expect((left.body as TripSnapshot).activity[0].message).toBe('Neha leaves after Day 4');
    expect((await admin.post(`${url}/rejoin`, { activeFrom: dayStart(4) })).status).toBe(400);
    expect((await admin.post(`${url}/rejoin`, { activeFrom: dayStart(6) })).status).toBe(200);
    const trip = `/api/trips/${snapshot.trip.id}/expenses`;
    await admin.post(trip, equalExpense(adminId, 1000, at(5)));
    const final = await admin.post(trip, equalExpense(adminId, 1000, at(6)));
    const body: TripSnapshot = final.body;
    const day6 = body.expenses.find((e) => e.occurredAt === at(6));
    const day5 = body.expenses.find((e) => e.occurredAt === at(5));
    expect(day5?.shares[lateId]).toBeUndefined();
    expect(day6?.shares[lateId]).toBe(500);
  });

  it('keeps at least one admin and limits who can edit whom', async () => {
    const { admin, late, snapshot, adminId, lateId } = await createParty();
    const base = `/api/trips/${snapshot.trip.id}/members`;
    const adminVersion = versionOf(snapshot, adminId);
    const lateVersion = versionOf(snapshot, lateId);
    expect((await admin.patch(`${base}/${adminId}`, { role: 'MEMBER', version: adminVersion })).status).toBe(400);
    expect((await late.patch(`${base}/${adminId}`, { displayName: 'X', version: adminVersion })).status).toBe(403);
    expect((await late.patch(`${base}/${lateId}`, { role: 'ADMIN', version: lateVersion })).status).toBe(403);
    expect((await admin.patch(`${base}/${lateId}`, { role: 'ADMIN', version: lateVersion })).status).toBe(200);
    expect((await admin.patch(`${base}/${adminId}`, { role: 'MEMBER', version: adminVersion })).status).toBe(200);
  });

  it('requires a version on member updates', async () => {
    const { admin, snapshot, lateId } = await createParty();
    const res = await admin.patch(`/api/trips/${snapshot.trip.id}/members/${lateId}`, { displayName: 'Neha K' });
    expect(res.status).toBe(400);
    const body: ApiErrorBody = res.body;
    expect(body.error.code).toBe('VALIDATION');
    expect(body.error.fields?.version).toBeTruthy();
  });

  it('rejects a stale member edit and keeps the first change', async () => {
    const { admin, late, snapshot, lateId } = await createParty();
    const url = `/api/trips/${snapshot.trip.id}/members/${lateId}`;
    const version = versionOf(snapshot, lateId);
    const first = await admin.patch(url, { displayName: 'Neha K', version });
    expect(first.status).toBe(200);
    const stale = await late.patch(url, { displayName: 'Neha S', version });
    expect(stale.status).toBe(409);
    const error: ApiErrorBody = stale.body;
    expect(error.error.code).toBe('CONFLICT');
    const snap: TripSnapshot = (await admin.get(`/api/trips/${snapshot.trip.id}`)).body;
    const neha = snap.members.find((m) => m.id === lateId);
    expect(neha?.displayName).toBe('Neha K');
    expect(neha?.version).toBe(version + 1);
  });

  it('bumps the version on every write to a person', async () => {
    const { admin, late, snapshot, lateId } = await createParty();
    const url = `/api/trips/${snapshot.trip.id}/members/${lateId}`;
    const start = versionOf(snapshot, lateId);
    const left = await admin.patch(url, { activeUntil: dayStart(5), version: start });
    expect(left.status).toBe(200);
    expect(versionOf(left.body as TripSnapshot, lateId)).toBe(start + 1);
    const back = await admin.post(`${url}/rejoin`, { activeFrom: dayStart(6) });
    expect(back.status).toBe(200);
    expect(versionOf(back.body as TripSnapshot, lateId)).toBe(start + 2);
    expect((await late.patch('/api/me', { upiId: 'neha@okaxis' })).status).toBe(200);
    const afterUpi: TripSnapshot = (await admin.get(`/api/trips/${snapshot.trip.id}`)).body;
    expect(versionOf(afterUpi, lateId)).toBe(start + 3);
    expect((await admin.patch(url, { displayName: 'Neha K', version: start + 1 })).status).toBe(409);
    const current = await admin.patch(url, { displayName: 'Neha K', version: start + 3 });
    expect(current.status).toBe(200);
    expect(versionOf(current.body as TripSnapshot, lateId)).toBe(start + 4);
  });
});

describe('route', () => {
  it('inserts between stops and copies the travel mode', async () => {
    const { admin, snapshot } = await createParty();
    const [origin, destination] = snapshot.stops;
    const base = `/api/trips/${snapshot.trip.id}`;
    expect((await admin.put(`${base}/legs`, { fromStopId: origin.id, toStopId: destination.id, mode: 'TRAIN' })).status).toBe(200);
    const added = await admin.post(`${base}/stops`, { name: 'Pune', afterStopId: origin.id });
    const body: TripSnapshot = added.body;
    expect(body.stops.map((s) => s.name)).toEqual(['Mumbai', 'Pune', 'Goa']);
    const pune = body.stops[1];
    const modes = body.legs.filter((l) => l.fromStopId === pune.id || l.toStopId === pune.id).map((l) => l.mode);
    expect(modes).toEqual(['TRAIN', 'TRAIN']);
  });

  it('keeps both stops when two people insert into the same gap', async () => {
    const { admin, late, snapshot } = await createParty();
    const [origin] = snapshot.stops;
    const base = `/api/trips/${snapshot.trip.id}`;
    const [a, b] = await Promise.all([
      admin.post(`${base}/stops`, { name: 'Lonavala', afterStopId: origin.id }),
      late.post(`${base}/stops`, { name: 'Kolhapur', afterStopId: origin.id }),
    ]);
    expect([a.status, b.status]).toEqual([201, 201]);
    const snap: TripSnapshot = (await admin.get(base)).body;
    expect(snap.stops).toHaveLength(4);
    const [first, second] = snap.stops.slice(1, 3);
    await ctx.database.db.update(stops).set({ orderKey: first.orderKey }).where(eq(stops.id, second.id));
    const between = await admin.post(`${base}/stops`, { name: 'Satara', afterStopId: first.id });
    expect(between.status).toBe(201);
    const names = (between.body as TripSnapshot).stops.map((s) => s.name);
    expect(names[0]).toBe('Mumbai');
    expect(names[names.length - 1]).toBe('Goa');
    expect(names.indexOf('Satara')).toBe(names.indexOf(first.name) + 1);
  });

  it('moves, reorders and removes stops', async () => {
    const { admin, snapshot } = await createParty();
    const base = `/api/trips/${snapshot.trip.id}`;
    await admin.post(`${base}/stops`, { name: 'A' });
    await admin.post(`${base}/stops`, { name: 'B' });
    const res = await admin.post(`${base}/stops`, { name: 'C' });
    let snap: TripSnapshot = res.body;
    expect(snap.stops.map((s) => s.name)).toEqual(['Mumbai', 'A', 'B', 'C', 'Goa']);
    const [origin, a, b, c] = snap.stops;
    snap = (await admin.post(`${base}/stops/${c.id}/move`, { afterStopId: origin.id, beforeStopId: a.id })).body;
    expect(snap.stops.map((s) => s.name)).toEqual(['Mumbai', 'C', 'A', 'B', 'Goa']);
    snap = (await admin.put(`${base}/route/order`, { order: [b.id, a.id, c.id] })).body;
    expect(snap.stops.map((s) => s.name)).toEqual(['Mumbai', 'B', 'A', 'C', 'Goa']);
    expect((await admin.put(`${base}/route/order`, { order: [b.id, a.id] })).status).toBe(400);
    snap = (await admin.delete(`${base}/stops/${a.id}`)).body;
    expect(snap.stops.map((s) => s.name)).toEqual(['Mumbai', 'B', 'C', 'Goa']);
    expect((await admin.delete(`${base}/stops/${origin.id}`)).status).toBe(400);
    expect((await admin.post(`${base}/stops/${origin.id}/move`, { afterStopId: b.id, beforeStopId: null })).status).toBe(400);
  });

  it('detects stale stop edits', async () => {
    const { admin, late, snapshot } = await createParty();
    const stop = snapshot.stops[1];
    const url = `/api/trips/${snapshot.trip.id}/stops/${stop.id}`;
    expect((await admin.patch(url, { notes: 'Beach shack', version: stop.version })).status).toBe(200);
    expect((await late.patch(url, { notes: 'Other', version: stop.version })).status).toBe(409);
  });
});

describe('closing a trip', () => {
  it('locks changes until reopened and only admins can close', async () => {
    const { admin, late, snapshot, adminId } = await createParty();
    const base = `/api/trips/${snapshot.trip.id}`;
    expect((await late.post(`${base}/close`)).status).toBe(403);
    const closed = await admin.post(`${base}/close`);
    expect((closed.body as TripSnapshot).trip.status).toBe('CLOSED');
    const blocked = await admin.post(`${base}/expenses`, equalExpense(adminId, 1000, at(2)));
    expect(blocked.status).toBe(423);
    expect((await admin.post(`${base}/reopen`)).status).toBe(200);
    expect((await admin.post(`${base}/expenses`, equalExpense(adminId, 1000, at(2)))).status).toBe(201);
  });

  it('builds the report', async () => {
    const { admin, snapshot, adminId } = await createParty();
    const base = `/api/trips/${snapshot.trip.id}`;
    await admin.post(`${base}/expenses`, equalExpense(adminId, 5000, at(1)));
    await admin.post(`${base}/expenses`, equalExpense(adminId, 3000, at(0)));
    const report: TripReport = (await admin.get(`${base}/report`)).body;
    expect(report.dayCount).toBe(6);
    expect(report.byDay[0].label).toBe('Before');
    expect(report.byDay[0].totalMinor).toBe(3000);
    expect(report.totalMinor).toBe(8000);
  });
});

describe('demo sandbox', () => {
  it('seeds a finished trip with four personas', async () => {
    const res = await client(ctx.app).post('/api/demo/start');
    expect(res.status).toBe(201);
    const demo: DemoStartDto = res.body;
    expect(demo.personas.map((p) => p.name)).toEqual(['Aman', 'Riya', 'Karan', 'Neha']);
    const neha = demo.personas[3];
    const snap: TripSnapshot = (await client(ctx.app, neha.token).get(`/api/trips/${demo.tripId}`)).body;
    expect(snap.me.memberId).toBe(neha.memberId);
    expect(snap.trip.isDemo).toBe(true);
    expect(snap.totalMinor).toBe(2929000);
    expect(snap.stops.map((s) => s.name)).toEqual(['Delhi', 'Jaipur', 'Ajmer', 'Pushkar', 'Udaipur']);
    expect(snap.legs).toHaveLength(4);
    expect(snap.plan.length).toBeLessThanOrEqual(3);
    expect(Object.values(snap.ledger).reduce((sum, m) => sum + m.net, 0)).toBe(0);
    const karan = snap.members.find((m) => m.displayName === 'Karan');
    expect(karan?.periods[0].activeUntil).not.toBeNull();

    const payer = client(ctx.app, demo.personas[0].token);
    let last: TripSnapshot = snap;
    for (const t of snap.plan) {
      last = (await payer.post(`/api/trips/${demo.tripId}/transfers`, { ...t, method: 'UPI' })).body;
    }
    expect(last.settled).toBe(true);
  });

  it('gzips a large snapshot when the client accepts it', async () => {
    const res = await client(ctx.app).post('/api/demo/start');
    const demo: DemoStartDto = res.body;
    const reader = client(ctx.app, demo.personas[0].token);
    const url = `/api/trips/${demo.tripId}`;
    const zipped = await reader.get(url).set('Accept-Encoding', 'gzip');
    expect(zipped.status).toBe(200);
    expect(zipped.headers['content-encoding']).toBe('gzip');
    expect((zipped.body as TripSnapshot).trip.id).toBe(demo.tripId);
    const plain = await reader.get(url).set('Accept-Encoding', 'identity');
    expect(plain.status).toBe(200);
    expect(plain.headers['content-encoding']).toBeUndefined();
  });

  it('cleans up idle sandboxes', async () => {
    const res = await client(ctx.app).post('/api/demo/start');
    const demo: DemoStartDto = res.body;
    const removed = await ctx.container.demo.cleanup(1, Date.now() + 2 * 3_600_000);
    expect(removed).toBeGreaterThanOrEqual(1);
    expect((await client(ctx.app, demo.personas[0].token).get(`/api/trips/${demo.tripId}`)).status).toBe(404);
    expect((await client(ctx.app, demo.personas[0].token).get('/api/me')).status).toBe(401);
  });
});

describe('search engines', () => {
  it('marks every API response as not for indexing', async () => {
    const root = await client(ctx.app).get('/');
    expect(root.status).toBe(200);
    expect(root.headers['x-robots-tag']).toBe(NOINDEX);
    const missing = await client(ctx.app).get('/robots.txt');
    expect(missing.status).toBe(404);
    expect(missing.headers['x-robots-tag']).toBe(NOINDEX);
    const unauthorised = await client(ctx.app).get('/api/me');
    expect(unauthorised.status).toBe(401);
    expect(unauthorised.headers['x-robots-tag']).toBe(NOINDEX);
  });
});
