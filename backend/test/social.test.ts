import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  formatMoney,
  retentionDate,
  type ApiErrorBody,
  type EmailInviteDto,
  type TripDeleteResultDto,
  type TripHistoryDto,
  type TripSnapshot,
  type TripSummaryDto,
  type UserSearchDto,
} from '@tripsplit/shared';
import { users } from '../src/db/schema';
import { END, account, at, client, dayStart, setup, tripInput, type TestAccount, type TestContext } from './helpers';

let ctx: TestContext;

beforeAll(async () => {
  ctx = await setup();
});

afterAll(async () => {
  await ctx.database.close();
});

function errorOf(body: ApiErrorBody): ApiErrorBody['error'] {
  return body.error;
}

async function createTrip(owner: TestAccount, input: object = tripInput()): Promise<TripSnapshot> {
  const res = await client(ctx.app, owner.token).post('/api/trips', input);
  expect(res.status).toBe(201);
  const snapshot: TripSnapshot = res.body;
  return snapshot;
}

async function addAccount(owner: TestAccount, tripId: string, person: TestAccount, day = 1) {
  return client(ctx.app, owner.token).post(`/api/trips/${tripId}/members/account`, { userId: person.userId, activeFrom: dayStart(day) });
}

async function search(viewer: TestAccount, q: string, tripId?: string) {
  return client(ctx.app, viewer.token)
    .get('/api/users/search')
    .query(tripId ? { q, tripId } : { q });
}

function memberIdOf(snapshot: TripSnapshot, userId: string): string {
  const member = snapshot.members.find((m) => m.userId === userId);
  if (!member) throw new Error('member missing');
  return member.id;
}

async function owingParty() {
  const aman = await account(ctx, 'Aman');
  const neha = await account(ctx, 'Neha');
  const trip = await createTrip(aman);
  const added = await addAccount(aman, trip.trip.id, neha);
  const snapshot: TripSnapshot = added.body;
  const adminId = trip.me.memberId;
  const nehaId = memberIdOf(snapshot, neha.userId);
  await client(ctx.app, aman.token).post(`/api/trips/${trip.trip.id}/expenses`, {
    title: 'Dinner',
    amountMinor: 100000,
    category: 'FOOD',
    occurredAt: at(2),
    paidByMemberId: adminId,
    splitType: 'EQUAL',
    scope: 'ALL',
    participants: [],
  });
  return { aman, neha, tripId: trip.trip.id, adminId, nehaId };
}

describe('user search', () => {
  it('finds people by username prefix in alphabetical order and leaves out the viewer', async () => {
    const quill = await account(ctx, 'Quill');
    const quinn = await account(ctx, 'Quinn');
    const res = await search(quill, '@QUI');
    expect(res.status).toBe(200);
    const body: UserSearchDto = res.body;
    expect(body.kind).toBe('USERNAME');
    expect(body.query).toBe('@QUI');
    const names = body.users.map((u) => u.username);
    expect(names).toContain(quinn.username);
    expect(names).not.toContain(quill.username);
    expect([...names].sort()).toEqual(names);
    expect(body.users.find((u) => u.username === quinn.username)).toEqual({
      id: quinn.userId,
      username: quinn.username,
      name: 'Quinn',
      inTrip: false,
    });
  });

  it('matches a whole email exactly', async () => {
    const viewer = await account(ctx, 'Viewer');
    const target = await account(ctx, 'Target');
    const exact: UserSearchDto = (await search(viewer, target.email.toUpperCase())).body;
    expect(exact.kind).toBe('EMAIL');
    expect(exact.users.map((u) => u.id)).toEqual([target.userId]);
    const missing: UserSearchDto = (await search(viewer, 'nobody.at.all@example.com')).body;
    expect(missing).toEqual({ query: 'nobody.at.all@example.com', kind: 'EMAIL', users: [] });
    const none: UserSearchDto = (await search(viewer, 'xqzv')).body;
    expect(none.users).toEqual([]);
  });

  it('marks who is already on a trip and only lets members ask', async () => {
    const aman = await account(ctx, 'Aman');
    const neha = await account(ctx, 'Neha');
    const outsider = await account(ctx, 'Outsider');
    const trip = await createTrip(aman);
    expect((await addAccount(aman, trip.trip.id, neha)).status).toBe(201);
    const found: UserSearchDto = (await search(aman, neha.username, trip.trip.id)).body;
    expect(found.users.find((u) => u.id === neha.userId)?.inTrip).toBe(true);
    const other: UserSearchDto = (await search(aman, outsider.username, trip.trip.id)).body;
    expect(other.users.find((u) => u.id === outsider.userId)?.inTrip).toBe(false);
    expect((await search(outsider, neha.username, trip.trip.id)).status).toBe(403);
    expect((await client(ctx.app).get('/api/users/search').query({ q: 'ne' })).status).toBe(401);
  });
});

describe('adding accounts to a trip', () => {
  it('adds a person by account and names them in the feed', async () => {
    const aman = await account(ctx, 'Aman');
    const neha = await account(ctx, 'Neha');
    const trip = await createTrip(aman);
    const res = await addAccount(aman, trip.trip.id, neha, 2);
    expect(res.status).toBe(201);
    const snapshot: TripSnapshot = res.body;
    const added = snapshot.members.find((m) => m.userId === neha.userId);
    expect(added?.displayName).toBe('Neha');
    expect(added?.periods[0].activeFrom).toBe(dayStart(2));
    expect(snapshot.activity[0].type).toBe('MEMBER_ADDED');
    expect(snapshot.activity[0].message).toBe(`Aman added @${neha.username} from Day 2`);
    const theirs: TripSummaryDto[] = (await client(ctx.app, neha.token).get('/api/trips')).body;
    expect(theirs.map((t) => t.id)).toContain(trip.trip.id);
  });

  it('refuses duplicates and unknown accounts', async () => {
    const aman = await account(ctx, 'Aman');
    const neha = await account(ctx, 'Neha');
    const trip = await createTrip(aman);
    await addAccount(aman, trip.trip.id, neha);
    const again = await addAccount(aman, trip.trip.id, neha);
    expect(again.status).toBe(409);
    expect(errorOf(again.body).message).toBe(`@${neha.username} is already on this trip`);
    const ghost = await client(ctx.app, aman.token).post(`/api/trips/${trip.trip.id}/members/account`, {
      userId: 'not-a-real-user',
      activeFrom: dayStart(1),
    });
    expect(ghost.status).toBe(404);
  });

  it('brings back someone who had hidden the trip', async () => {
    const aman = await account(ctx, 'Aman');
    const neha = await account(ctx, 'Neha');
    const trip = await createTrip(aman);
    await addAccount(aman, trip.trip.id, neha);
    const hidden: TripDeleteResultDto = (await client(ctx.app, neha.token).delete(`/api/trips/${trip.trip.id}`)).body;
    expect(hidden.mode).toBe('HIDDEN');
    const found: UserSearchDto = (await search(aman, neha.username, trip.trip.id)).body;
    expect(found.users.find((u) => u.id === neha.userId)?.inTrip).toBe(false);
    const back = await addAccount(aman, trip.trip.id, neha);
    expect(back.status).toBe(201);
    expect((back.body as TripSnapshot).activity[0].message).toBe(`Aman added @${neha.username} back to the trip`);
    const after: UserSearchDto = (await search(aman, neha.username, trip.trip.id)).body;
    expect(after.users.find((u) => u.id === neha.userId)?.inTrip).toBe(true);
    const theirs: TripSummaryDto[] = (await client(ctx.app, neha.token).get('/api/trips')).body;
    expect(theirs.map((t) => t.id)).toContain(trip.trip.id);
  });
});

describe('email invites', () => {
  it('emails a join link and holds off on repeats', async () => {
    const aman = await account(ctx, 'Aman');
    const trip = await createTrip(aman, tripInput('Goa <Getaway>'));
    const res = await client(ctx.app, aman.token).post(`/api/trips/${trip.trip.id}/invites/email`, { email: ' Friend@Example.com ' });
    expect(res.status).toBe(200);
    const body: EmailInviteDto = res.body;
    expect(body).toEqual({ email: 'friend@example.com', resendInSeconds: 600 });

    const mail = ctx.mailer.latest('friend@example.com');
    const link = `${ctx.container.config.appUrl}/j/${trip.trip.joinCode}?email=friend%40example.com`;
    expect(mail?.subject).toBe('Aman invited you to Goa <Getaway> on TripSplit');
    expect(mail?.text).toContain(link);
    expect(mail?.text).toContain('Mumbai to Goa');
    expect(mail?.text).toContain('12 Dec to 17 Dec 2026');
    expect(mail?.html).toContain(`href="${link}"`);
    expect(mail?.html).toContain('Goa &lt;Getaway&gt;');
    expect(mail?.html).not.toContain('Goa <Getaway>');

    const repeat = await client(ctx.app, aman.token).post(`/api/trips/${trip.trip.id}/invites/email`, { email: 'friend@example.com' });
    expect(repeat.status).toBe(429);
    expect(errorOf(repeat.body).message).toMatch(/10 minutes/);
  });

  it('points to search when the email already has an account', async () => {
    const aman = await account(ctx, 'Aman');
    const neha = await account(ctx, 'Neha');
    const trip = await createTrip(aman);
    const res = await client(ctx.app, aman.token).post(`/api/trips/${trip.trip.id}/invites/email`, { email: neha.email });
    expect(res.status).toBe(409);
    expect(errorOf(res.body).message).toBe(`That email belongs to @${neha.username}. Add them from search instead.`);
  });

  it('lets any member invite but not outsiders', async () => {
    const { neha, tripId } = await owingParty();
    const outsider = await account(ctx, 'Outsider');
    expect((await client(ctx.app, neha.token).post(`/api/trips/${tripId}/invites/email`, { email: 'pal@example.com' })).status).toBe(200);
    expect((await client(ctx.app, outsider.token).post(`/api/trips/${tripId}/invites/email`, { email: 'pal2@example.com' })).status).toBe(
      403,
    );
  });
});

describe('trip history', () => {
  it('lists upcoming trips first with what each person may delete', async () => {
    const { aman, neha, tripId } = await owingParty();
    const past = await createTrip(aman, { ...tripInput('Old Rishikesh'), startDate: '2026-01-02', endDate: '2026-01-04' });

    const mine: TripHistoryDto[] = (await client(ctx.app, aman.token).get('/api/me/trips')).body;
    expect(mine.map((t) => t.id)).toEqual([tripId, past.trip.id]);
    expect(mine[0]).toMatchObject({
      role: 'ADMIN',
      settled: false,
      deleteMode: 'DELETE',
      canDelete: false,
      deleteBlockedReason: 'Everyone has to settle up before this trip can be deleted',
      deletesOn: retentionDate(END),
      myNet: 50000,
      memberCount: 2,
    });
    expect(Date.parse(mine[0].joinedAt)).not.toBeNaN();
    expect(mine[1]).toMatchObject({ settled: true, canDelete: true, deleteBlockedReason: null, deletesOn: '2026-04-04' });

    const theirs: TripHistoryDto[] = (await client(ctx.app, neha.token).get('/api/me/trips')).body;
    expect(theirs).toHaveLength(1);
    expect(theirs[0]).toMatchObject({
      role: 'MEMBER',
      deleteMode: 'HIDE',
      canDelete: false,
      deleteBlockedReason: `You still owe ${formatMoney(50000, 'INR')}. Settle up before removing this trip.`,
    });
  });
});

describe('deleting trips', () => {
  it('waits for everyone to settle, then deletes the trip for all', async () => {
    const { aman, neha, tripId, adminId, nehaId } = await owingParty();
    const blocked = await client(ctx.app, aman.token).delete(`/api/trips/${tripId}`);
    expect(blocked.status).toBe(409);
    expect(errorOf(blocked.body).message).toBe('Everyone has to settle up before this trip can be deleted');

    const paid = await client(ctx.app, neha.token).post(`/api/trips/${tripId}/transfers`, {
      fromMemberId: nehaId,
      toMemberId: adminId,
      amountMinor: 50000,
      method: 'UPI',
    });
    expect((paid.body as TripSnapshot).settled).toBe(true);
    const deleted = await client(ctx.app, aman.token).delete(`/api/trips/${tripId}`);
    expect(deleted.status).toBe(200);
    const result: TripDeleteResultDto = deleted.body;
    expect(result).toEqual({ tripId, mode: 'DELETED' });
    expect((await client(ctx.app, neha.token).get(`/api/trips/${tripId}`)).status).toBe(404);
    const theirs: TripHistoryDto[] = (await client(ctx.app, neha.token).get('/api/me/trips')).body;
    expect(theirs.map((t) => t.id)).not.toContain(tripId);
  });

  it('only hides the trip for a member, and only once they are square', async () => {
    const { aman, neha, tripId, adminId, nehaId } = await owingParty();
    const owing = await client(ctx.app, neha.token).delete(`/api/trips/${tripId}`);
    expect(owing.status).toBe(409);
    expect(errorOf(owing.body).message).toBe(`You still owe ${formatMoney(50000, 'INR')}. Settle up before removing this trip.`);

    await client(ctx.app, neha.token).post(`/api/trips/${tripId}/transfers`, {
      fromMemberId: nehaId,
      toMemberId: adminId,
      amountMinor: 50000,
      method: 'CASH',
    });
    const hidden = await client(ctx.app, neha.token).delete(`/api/trips/${tripId}`);
    expect(hidden.body).toEqual({ tripId, mode: 'HIDDEN' });
    const list: TripSummaryDto[] = (await client(ctx.app, neha.token).get('/api/trips')).body;
    expect(list.map((t) => t.id)).not.toContain(tripId);
    const history: TripHistoryDto[] = (await client(ctx.app, neha.token).get('/api/me/trips')).body;
    expect(history.map((t) => t.id)).not.toContain(tripId);
    const snapshot: TripSnapshot = (await client(ctx.app, aman.token).get(`/api/trips/${tripId}`)).body;
    expect(snapshot.members.some((m) => m.userId === neha.userId)).toBe(true);
  });

  it('tells an admin who is owed money that the group has to settle first', async () => {
    const { aman, tripId } = await owingParty();
    const history: TripHistoryDto[] = (await client(ctx.app, aman.token).get('/api/me/trips')).body;
    const entry = history.find((t) => t.id === tripId);
    expect(entry?.canDelete).toBe(false);
  });
});

describe('retention', () => {
  it('removes regular trips that ended more than ninety days ago', async () => {
    const aman = await account(ctx, 'Aman');
    const old = await createTrip(aman, { ...tripInput('Long Gone'), startDate: '2025-12-01', endDate: '2025-12-05' });
    const edge = await createTrip(aman, { ...tripInput('Just Inside'), startDate: '2026-01-01', endDate: '2026-01-10' });
    const current = await createTrip(aman);
    const [row] = await ctx.container.db.select().from(users).where(eq(users.id, aman.userId));
    const demo = await ctx.container.trips.createRecords(row, {
      ...tripInput('Old Demo'),
      startDate: '2025-11-01',
      endDate: '2025-11-02',
      isDemo: true,
    });

    const removed = await ctx.container.retention.sweep(Date.parse('2026-04-10T06:00:00Z'));
    expect(removed).toBeGreaterThanOrEqual(1);
    expect((await client(ctx.app, aman.token).get(`/api/trips/${old.trip.id}`)).status).toBe(404);
    expect((await client(ctx.app, aman.token).get(`/api/trips/${edge.trip.id}`)).status).toBe(200);
    expect((await client(ctx.app, aman.token).get(`/api/trips/${current.trip.id}`)).status).toBe(200);
    expect((await client(ctx.app, aman.token).get(`/api/trips/${demo.trip.id}`)).status).toBe(200);
  });
});
