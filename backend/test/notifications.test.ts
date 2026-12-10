import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  NOTIFICATION_PAGE_SIZE,
  describeNotification,
  type ApiErrorBody,
  type NotificationPageDto,
  type TripSnapshot,
  type UnreadCountDto,
} from '@tripsplit/shared';
import { notifications } from '../src/db/schema';
import { exitedChangeMessage } from '../src/services/exit-guard';
import { NotificationService } from '../src/services/notification.service';
import { account, at, client, dayStart, setup, tripInput, type TestAccount, type TestContext } from './helpers';

let ctx: TestContext;

beforeAll(async () => {
  ctx = await setup();
});

afterAll(async () => {
  await ctx.database.close();
});

async function inbox(person: TestAccount, cursor?: string): Promise<NotificationPageDto> {
  const res = await client(ctx.app, person.token)
    .get('/api/notifications')
    .query(cursor ? { cursor } : {});
  expect(res.status).toBe(200);
  return res.body;
}

async function group() {
  const aman = await account(ctx, 'Aman');
  const neha = await account(ctx, 'Neha');
  const ravi = await account(ctx, 'Ravi');
  const created: TripSnapshot = (await client(ctx.app, aman.token).post('/api/trips', tripInput('Coorg Weekend'))).body;
  const tripId = created.trip.id;
  for (const person of [neha, ravi]) {
    expect((await client(ctx.app, person.token).post(`/api/join/${created.trip.joinCode}`, { activeFrom: dayStart(1) })).status).toBe(201);
  }
  const snapshot: TripSnapshot = (await client(ctx.app, aman.token).get(`/api/trips/${tripId}`)).body;
  const idOf = (userId: string) => snapshot.members.find((m) => m.userId === userId)?.id ?? '';
  await client(ctx.app, aman.token).post('/api/notifications/read-all');
  return { aman, neha, ravi, tripId, amanId: idOf(aman.userId), nehaId: idOf(neha.userId), raviId: idOf(ravi.userId) };
}

describe('notification feed', () => {
  it('tells admins when someone joins with the code', async () => {
    const aman = await account(ctx, 'Aman');
    const neha = await account(ctx, 'Neha');
    const created: TripSnapshot = (await client(ctx.app, aman.token).post('/api/trips', tripInput('Hampi Trail'))).body;
    await client(ctx.app, neha.token).post(`/api/join/${created.trip.joinCode}`, { activeFrom: dayStart(1) });
    const page = await inbox(aman);
    expect(page.unread).toBe(1);
    expect(page.items[0]).toMatchObject({ type: 'MEMBER_JOINED', actorName: 'Neha', tripId: created.trip.id, tripName: 'Hampi Trail' });
    expect(describeNotification(page.items[0])).toBe('Neha joined Hampi Trail');
    expect((await inbox(neha)).items).toEqual([]);
  });

  it('tells the people in a split but not the person who added it', async () => {
    const { aman, neha, ravi, tripId, amanId, raviId } = await group();
    const added = await client(ctx.app, neha.token).post(`/api/trips/${tripId}/expenses`, {
      title: 'Coffee',
      amountMinor: 30000,
      category: 'FOOD',
      occurredAt: at(1),
      paidByMemberId: amanId,
      splitType: 'EQUAL',
      scope: 'ALL',
      participants: [{ memberId: raviId, kind: 'EXCLUDED' }],
    });
    expect(added.status).toBe(201);
    const amans = await inbox(aman);
    expect(amans.items[0]).toMatchObject({
      type: 'EXPENSE_ADDED',
      actorName: 'Neha',
      subject: 'Coffee',
      amountMinor: 30000,
      currency: 'INR',
    });
    expect(describeNotification(amans.items[0])).toBe('Neha added Coffee (₹300) to Coorg Weekend and split it with you');
    expect((await inbox(ravi)).items.some((item) => item.type === 'EXPENSE_ADDED')).toBe(false);
    expect((await inbox(neha)).items.some((item) => item.type === 'EXPENSE_ADDED')).toBe(false);
  });

  it('tells both sides of a payment someone else recorded', async () => {
    const { aman, neha, ravi, tripId, nehaId, raviId } = await group();
    const paid = await client(ctx.app, aman.token).post(`/api/trips/${tripId}/transfers`, {
      fromMemberId: nehaId,
      toMemberId: raviId,
      amountMinor: 12000,
      method: 'UPI',
    });
    expect(paid.status).toBe(201);
    const received = (await inbox(ravi)).items[0];
    expect(received).toMatchObject({ type: 'PAYMENT_RECEIVED', subject: 'Neha', amountMinor: 12000 });
    expect(describeNotification(received)).toBe('Neha paid you ₹120 in Coorg Weekend');
    const sent = (await inbox(neha)).items[0];
    expect(sent).toMatchObject({ type: 'PAYMENT_SENT', subject: 'Ravi', actorName: 'Aman' });
    expect(describeNotification(sent)).toBe('Aman recorded your payment of ₹120 to Ravi in Coorg Weekend');
    expect((await inbox(aman)).unread).toBe(0);
  });

  it('tells everyone when the trip closes and reopens', async () => {
    const { aman, neha, ravi, tripId } = await group();
    await client(ctx.app, aman.token).post(`/api/trips/${tripId}/close`);
    await client(ctx.app, aman.token).post(`/api/trips/${tripId}/close`);
    await client(ctx.app, aman.token).post(`/api/trips/${tripId}/reopen`);
    for (const person of [neha, ravi]) {
      const types = (await inbox(person)).items.map((item) => item.type);
      expect(types.slice(0, 2)).toEqual(['TRIP_REOPENED', 'TRIP_CLOSED']);
      expect(types.filter((type) => type === 'TRIP_CLOSED')).toHaveLength(1);
    }
    expect((await inbox(aman)).unread).toBe(0);
  });

  it('pages through older notifications and marks them read', async () => {
    const { aman, neha, tripId } = await group();
    const at0 = Date.now();
    await ctx.container.db.insert(notifications).values(
      Array.from({ length: NOTIFICATION_PAGE_SIZE + 5 }, (_, index) => ({
        id: `seed-${aman.userId}-${String(index).padStart(2, '0')}`,
        userId: aman.userId,
        type: 'TRIP_CLOSED' as const,
        tripId,
        tripName: 'Coorg Weekend',
        actorName: 'Neha',
        createdAt: new Date(at0 - (index + 1) * 1000),
      })),
    );
    const first = await inbox(aman);
    expect(first.items).toHaveLength(NOTIFICATION_PAGE_SIZE);
    expect(first.unread).toBe(NOTIFICATION_PAGE_SIZE + 5);
    expect(first.nextCursor).not.toBeNull();
    const second = await inbox(aman, first.nextCursor ?? '');
    expect(second.items).toHaveLength(7);
    expect(second.nextCursor).toBeNull();
    const ids = [...first.items, ...second.items].map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);

    const fresh = [...first.items, ...second.items].filter((item) => item.readAt === null).map((item) => item.id);
    const read = await client(ctx.app, aman.token).post('/api/notifications/read', { ids: [fresh[0], fresh[fresh.length - 1]] });
    const count: UnreadCountDto = read.body;
    expect(count).toEqual({ unread: NOTIFICATION_PAGE_SIZE + 3 });
    expect((await client(ctx.app, aman.token).get('/api/notifications/unread')).body).toEqual({ unread: NOTIFICATION_PAGE_SIZE + 3 });
    const foreign = await client(ctx.app, neha.token).post('/api/notifications/read', { ids: [first.items[1].id] });
    expect(foreign.body).toEqual({ unread: (await inbox(neha)).unread });
    expect((await client(ctx.app, aman.token).get('/api/notifications/unread')).body).toEqual({ unread: NOTIFICATION_PAGE_SIZE + 3 });
    expect((await client(ctx.app, aman.token).post('/api/notifications/read-all')).body).toEqual({ unread: 0 });
    expect((await inbox(aman)).items.every((item) => item.readAt !== null)).toBe(true);
  });

  it('rejects bad input and anonymous callers', async () => {
    const aman = await account(ctx, 'Aman');
    const bad = await client(ctx.app, aman.token).get('/api/notifications').query({ cursor: 'nonsense' });
    expect(bad.status).toBe(400);
    expect((bad.body as ApiErrorBody).error.message).toBe('That page link is not valid. Reload the notifications.');
    expect((await client(ctx.app, aman.token).post('/api/notifications/read', { ids: [] })).status).toBe(400);
    expect((await client(ctx.app).get('/api/notifications')).status).toBe(401);
    expect((await client(ctx.app).get('/api/invitations')).status).toBe(401);
  });

  it('stays quiet for demo trips', async () => {
    const before = await ctx.container.db.select({ id: notifications.id }).from(notifications);
    const demo = await client(ctx.app).post('/api/demo/start');
    expect(demo.status).toBe(201);
    const after = await ctx.container.db.select({ id: notifications.id }).from(notifications);
    expect(after).toHaveLength(before.length);
  });

  it('forgets notifications after ninety days', async () => {
    const aman = await account(ctx, 'Aman');
    await ctx.container.db.insert(notifications).values({
      id: `old-${aman.userId}`,
      userId: aman.userId,
      type: 'TRIP_DELETED',
      tripId: null,
      tripName: 'Long Ago',
      actorName: 'Neha',
      createdAt: new Date(Date.now() - 91 * 24 * 3600 * 1000),
    });
    await ctx.container.retention.sweep();
    const rows = await ctx.container.db
      .select()
      .from(notifications)
      .where(eq(notifications.id, `old-${aman.userId}`));
    expect(rows).toEqual([]);
  });
});

describe('notification helpers', () => {
  it('round trips a cursor and refuses broken ones', () => {
    const cursor = NotificationService.encodeCursor({ createdAt: new Date(1700000000000), id: 'abc.def' });
    expect(cursor).toBe('1700000000000.abc.def');
    expect(NotificationService.decodeCursor(cursor)).toEqual({ at: new Date(1700000000000), id: 'abc.def' });
    for (const broken of ['', '.abc', 'x.abc', '12.', '-5.abc']) expect(() => NotificationService.decodeCursor(broken)).toThrow();
  });

  it('names everyone an exited change would touch', () => {
    expect(exitedChangeMessage('PAYMENT', ['Neha'])).toBe('Neha already exited the trip settled, so payments can no longer involve them.');
    expect(exitedChangeMessage('MEMBERS', ['Neha', 'Ravi', 'Dev'])).toBe(
      'This would change what Neha, Ravi and Dev owe, but they already exited the trip settled. Pick other dates.',
    );
    expect(exitedChangeMessage('JOIN', [])).toContain('Someone');
  });
});
