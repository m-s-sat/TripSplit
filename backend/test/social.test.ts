import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  formatMoney,
  retentionDate,
  type ApiErrorBody,
  type DemoStartDto,
  type EmailInviteDto,
  type InvitationDto,
  type NotificationPageDto,
  type TripDeleteResultDto,
  type TripHistoryDto,
  type TripSnapshot,
  type TripSummaryDto,
  type UserSearchDto,
} from '@tripsplit/shared';
import { members, tripInvitations, users } from '../src/db/schema';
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

async function invite(owner: TestAccount, tripId: string, person: { userId: string }, day = 1) {
  return client(ctx.app, owner.token).post(`/api/trips/${tripId}/invitations`, { userId: person.userId, activeFrom: dayStart(day) });
}

async function accept(person: TestAccount, invitationId: string) {
  return client(ctx.app, person.token).post(`/api/invitations/${invitationId}/accept`);
}

function invitationIdFor(snapshot: TripSnapshot, userId: string): string {
  const found = snapshot.invitations.find((entry) => entry.invitee.id === userId);
  if (!found) throw new Error('invitation missing');
  return found.id;
}

async function addAccount(owner: TestAccount, tripId: string, person: TestAccount, day = 1) {
  const sent = await invite(owner, tripId, person, day);
  expect(sent.status).toBe(201);
  const accepted = await accept(person, invitationIdFor(sent.body, person.userId));
  expect(accepted.status).toBe(201);
  return client(ctx.app, owner.token).get(`/api/trips/${tripId}`);
}

async function notificationsOf(person: TestAccount): Promise<NotificationPageDto> {
  const res = await client(ctx.app, person.token).get('/api/notifications');
  expect(res.status).toBe(200);
  return res.body;
}

async function settle(payer: TestAccount, tripId: string, fromMemberId: string, toMemberId: string, amountMinor = 50000) {
  const paid = await client(ctx.app, payer.token).post(`/api/trips/${tripId}/transfers`, {
    fromMemberId,
    toMemberId,
    amountMinor,
    method: 'UPI',
  });
  expect(paid.status).toBe(201);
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
      invitationId: null,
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
    expect((await addAccount(aman, trip.trip.id, neha)).status).toBe(200);
    const found: UserSearchDto = (await search(aman, neha.username, trip.trip.id)).body;
    expect(found.users.find((u) => u.id === neha.userId)?.inTrip).toBe(true);
    const other: UserSearchDto = (await search(aman, outsider.username, trip.trip.id)).body;
    expect(other.users.find((u) => u.id === outsider.userId)?.inTrip).toBe(false);
    expect((await search(outsider, neha.username, trip.trip.id)).status).toBe(403);
    expect((await client(ctx.app).get('/api/users/search').query({ q: 'ne' })).status).toBe(401);
  });
});

describe('invitations', () => {
  it('waits for the person to accept before they join', async () => {
    const aman = await account(ctx, 'Aman');
    const neha = await account(ctx, 'Neha');
    const trip = await createTrip(aman);
    const sent = await invite(aman, trip.trip.id, neha, 2);
    expect(sent.status).toBe(201);
    const snapshot: TripSnapshot = sent.body;
    expect(snapshot.members.some((m) => m.userId === neha.userId)).toBe(false);
    expect(snapshot.activity[0]).toMatchObject({ type: 'MEMBER_INVITED', message: `Aman invited @${neha.username}` });
    expect(snapshot.invitations).toEqual([
      expect.objectContaining({ invitee: { id: neha.userId, name: 'Neha', username: neha.username }, invitedBy: 'Aman', canCancel: true }),
    ]);
    expect((await client(ctx.app, neha.token).get(`/api/trips/${trip.trip.id}`)).status).toBe(403);

    const found: UserSearchDto = (await search(aman, neha.username, trip.trip.id)).body;
    expect(found.users.find((u) => u.id === neha.userId)).toMatchObject({ inTrip: false, invitationId: snapshot.invitations[0].id });

    const waiting: InvitationDto[] = (await client(ctx.app, neha.token).get('/api/invitations')).body;
    expect(waiting).toHaveLength(1);
    expect(waiting[0]).toMatchObject({
      status: 'PENDING',
      trip: { id: trip.trip.id, name: 'Goa Getaway', originLabel: 'Mumbai', destinationLabel: 'Goa', memberCount: 1 },
      inviter: { name: 'Aman', username: aman.username },
      activeFrom: dayStart(2),
    });
    const inbox = await notificationsOf(neha);
    expect(inbox.unread).toBe(1);
    expect(inbox.items[0]).toMatchObject({
      type: 'TRIP_INVITE',
      tripId: trip.trip.id,
      tripName: 'Goa Getaway',
      actorName: 'Aman',
      invitation: { id: waiting[0].id, status: 'PENDING' },
      readAt: null,
    });
    await vi.waitFor(() => expect(ctx.mailer.latest(neha.email)?.subject).toBe('Aman invited you to Goa Getaway on TripSplit'));
    expect(ctx.mailer.latest(neha.email)?.text).toContain(`See the invite: ${ctx.container.config.appUrl}/notifications`);

    const accepted = await accept(neha, waiting[0].id);
    expect(accepted.status).toBe(201);
    expect(accepted.body).toEqual({ tripId: trip.trip.id, memberId: expect.any(String) });
    const after: TripSnapshot = (await client(ctx.app, aman.token).get(`/api/trips/${trip.trip.id}`)).body;
    const joined = after.members.find((m) => m.userId === neha.userId);
    expect(joined?.periods[0].activeFrom).toBe(dayStart(2));
    expect(after.invitations).toEqual([]);
    expect(after.activity[0]).toMatchObject({ type: 'MEMBER_JOINED', message: 'Neha accepted the invite and joined from Day 2' });
    expect((await notificationsOf(aman)).items[0]).toMatchObject({ type: 'INVITE_ACCEPTED', actorName: 'Neha', tripId: trip.trip.id });
    const theirs: TripSummaryDto[] = (await client(ctx.app, neha.token).get('/api/trips')).body;
    expect(theirs.map((t) => t.id)).toContain(trip.trip.id);
    expect((await notificationsOf(neha)).unread).toBe(0);
    expect((await notificationsOf(neha)).items[0].invitation).toEqual({ id: waiting[0].id, status: 'ACCEPTED' });
    expect((await accept(neha, waiting[0].id)).status).toBe(409);
  });

  it('lets the person decline and holds off on asking again for a day', async () => {
    const aman = await account(ctx, 'Aman');
    const neha = await account(ctx, 'Neha');
    const trip = await createTrip(aman);
    const id = invitationIdFor((await invite(aman, trip.trip.id, neha)).body, neha.userId);
    const declined = await client(ctx.app, neha.token).post(`/api/invitations/${id}/decline`);
    expect(declined.status).toBe(200);
    expect((declined.body as InvitationDto).status).toBe('DECLINED');
    expect((await notificationsOf(aman)).items[0]).toMatchObject({ type: 'INVITE_DECLINED', actorName: 'Neha' });
    expect(((await client(ctx.app, aman.token).get(`/api/trips/${trip.trip.id}`)).body as TripSnapshot).invitations).toEqual([]);

    const soon = await invite(aman, trip.trip.id, neha);
    expect(soon.status).toBe(429);
    expect(errorOf(soon.body).message).toBe(`@${neha.username} declined a recent invite. You can invite them again in 24 hours.`);
    await ctx.container.db
      .update(tripInvitations)
      .set({ respondedAt: new Date(Date.now() - 25 * 3600 * 1000) })
      .where(eq(tripInvitations.id, id));
    expect((await invite(aman, trip.trip.id, neha)).status).toBe(201);
    expect((await accept(neha, id)).status).toBe(409);
  });

  it('lets the sender or an admin cancel, and tells the person it is gone', async () => {
    const { aman, neha, tripId } = await owingParty();
    const dev = await account(ctx, 'Dev');
    const ravi = await account(ctx, 'Ravi');
    const fromNeha = invitationIdFor((await invite(neha, tripId, dev)).body, dev.userId);
    const fromAman = invitationIdFor((await invite(aman, tripId, ravi)).body, ravi.userId);
    const nehaView: TripSnapshot = (await client(ctx.app, neha.token).get(`/api/trips/${tripId}`)).body;
    expect(nehaView.invitations.map((entry) => [entry.id, entry.canCancel])).toEqual([
      [fromNeha, true],
      [fromAman, false],
    ]);
    const refused = await client(ctx.app, neha.token).delete(`/api/trips/${tripId}/invitations/${fromAman}`);
    expect(refused.status).toBe(403);
    const cancelled = await client(ctx.app, aman.token).delete(`/api/trips/${tripId}/invitations/${fromNeha}`);
    expect(cancelled.status).toBe(200);
    expect((cancelled.body as TripSnapshot).activity[0].message).toBe(`Aman cancelled the invite for @${dev.username}`);
    const late = await accept(dev, fromNeha);
    expect(late.status).toBe(409);
    expect(errorOf(late.body).message).toBe('This invite was cancelled by the person who sent it');
    const inbox = await notificationsOf(dev);
    expect(inbox.unread).toBe(0);
    expect(inbox.items[0].invitation).toEqual({ id: fromNeha, status: 'CANCELLED' });
    expect((await client(ctx.app, aman.token).delete(`/api/trips/${tripId}/invitations/${fromNeha}`)).status).toBe(404);
  });

  it('refuses duplicates, members, strangers and expired invites', async () => {
    const aman = await account(ctx, 'Aman');
    const neha = await account(ctx, 'Neha');
    const dev = await account(ctx, 'Dev');
    const trip = await createTrip(aman);
    const first = await invite(aman, trip.trip.id, neha);
    const again = await invite(aman, trip.trip.id, neha);
    expect(again.status).toBe(409);
    expect(errorOf(again.body).message).toBe(`@${neha.username} already has an invite waiting`);
    expect((await invite(aman, trip.trip.id, { userId: 'not-a-real-user' })).status).toBe(404);
    expect((await invite(aman, trip.trip.id, aman)).status).toBe(400);
    expect((await invite(dev, trip.trip.id, neha)).status).toBe(403);
    expect((await accept(dev, invitationIdFor(first.body, neha.userId))).status).toBe(404);

    await accept(neha, invitationIdFor(first.body, neha.userId));
    const member = await invite(aman, trip.trip.id, neha);
    expect(member.status).toBe(409);
    expect(errorOf(member.body).message).toBe(`@${neha.username} is already on this trip`);

    const stale = invitationIdFor((await invite(aman, trip.trip.id, dev)).body, dev.userId);
    await ctx.container.db
      .update(tripInvitations)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(tripInvitations.id, stale));
    expect((await client(ctx.app, dev.token).get('/api/invitations')).body).toEqual([]);
    const expired = await accept(dev, stale);
    expect(expired.status).toBe(409);
    expect(errorOf(expired.body).message).toBe('This invite expired. Ask for a new one.');
    expect((await invite(aman, trip.trip.id, dev)).status).toBe(201);
  });

  it('counts a join by code as accepting the waiting invite', async () => {
    const aman = await account(ctx, 'Aman');
    const neha = await account(ctx, 'Neha');
    const trip = await createTrip(aman);
    const id = invitationIdFor((await invite(aman, trip.trip.id, neha)).body, neha.userId);
    const joined = await client(ctx.app, neha.token).post(`/api/join/${trip.trip.joinCode}`, { activeFrom: dayStart(1) });
    expect(joined.status).toBe(201);
    const [row] = await ctx.container.db.select().from(tripInvitations).where(eq(tripInvitations.id, id));
    expect(row?.status).toBe('ACCEPTED');
    const types = (await notificationsOf(aman)).items.map((item) => item.type);
    expect(types).toEqual(expect.arrayContaining(['INVITE_ACCEPTED', 'MEMBER_JOINED']));
  });

  it('keeps invites out of demo trips', async () => {
    const neha = await account(ctx, 'Neha');
    const demo = await client(ctx.app).post('/api/demo/start');
    const session: DemoStartDto = demo.body;
    const admin = session.personas.find((persona) => persona.role === 'ADMIN');
    if (!admin) throw new Error('demo admin missing');
    const res = await client(ctx.app, admin.token).post(`/api/trips/${session.tripId}/invitations`, {
      userId: neha.userId,
      activeFrom: dayStart(1),
    });
    expect(res.status).toBe(400);
  });
});

describe('exiting a trip', () => {
  it('lets a member exit only once they are square and locks them out', async () => {
    const { aman, neha, tripId, adminId, nehaId } = await owingParty();
    const owing = await client(ctx.app, neha.token).post(`/api/trips/${tripId}/exit`);
    expect(owing.status).toBe(409);
    expect(errorOf(owing.body).message).toBe(`You still owe ${formatMoney(50000, 'INR')}. Settle up before exiting this trip.`);

    await settle(neha, tripId, nehaId, adminId);
    const exited = await client(ctx.app, neha.token).post(`/api/trips/${tripId}/exit`);
    expect(exited.status).toBe(200);
    expect(exited.body).toEqual({ tripId, mode: 'EXITED' });
    const blocked = await client(ctx.app, neha.token).get(`/api/trips/${tripId}`);
    expect(blocked.status).toBe(403);
    expect(errorOf(blocked.body).message).toBe('You exited this trip. Ask someone on it to invite you again to come back.');
    const list: TripSummaryDto[] = (await client(ctx.app, neha.token).get('/api/trips')).body;
    expect(list.map((t) => t.id)).not.toContain(tripId);

    const view: TripSnapshot = (await client(ctx.app, aman.token).get(`/api/trips/${tripId}`)).body;
    const gone = view.members.find((m) => m.userId === neha.userId);
    expect(gone?.exitedAt).not.toBeNull();
    expect(view.activity[0]).toMatchObject({ type: 'MEMBER_EXITED', message: 'Neha exited the trip' });
    expect((await notificationsOf(aman)).items[0]).toMatchObject({ type: 'MEMBER_EXITED', actorName: 'Neha' });
    const found: UserSearchDto = (await search(aman, neha.username, tripId)).body;
    expect(found.users.find((u) => u.id === neha.userId)?.inTrip).toBe(false);
  });

  it('keeps an exited person settled and brings them back by invite', async () => {
    const { aman, neha, tripId, adminId, nehaId } = await owingParty();
    await settle(neha, tripId, nehaId, adminId);
    expect((await client(ctx.app, neha.token).post(`/api/trips/${tripId}/exit`)).status).toBe(200);
    const expense = {
      title: 'Snacks',
      amountMinor: 20000,
      category: 'FOOD',
      occurredAt: at(3),
      paidByMemberId: adminId,
      splitType: 'EQUAL',
      scope: 'ALL',
    };
    const refused = await client(ctx.app, aman.token).post(`/api/trips/${tripId}/expenses`, { ...expense, participants: [] });
    expect(refused.status).toBe(409);
    expect(errorOf(refused.body).message).toBe('Neha already exited the trip settled. Leave them out of this expense.');
    const fine = await client(ctx.app, aman.token).post(`/api/trips/${tripId}/expenses`, {
      ...expense,
      participants: [{ memberId: nehaId, kind: 'EXCLUDED' }],
    });
    expect(fine.status).toBe(201);
    const pay = await client(ctx.app, aman.token).post(`/api/trips/${tripId}/transfers`, {
      fromMemberId: adminId,
      toMemberId: nehaId,
      amountMinor: 100,
      method: 'CASH',
    });
    expect(pay.status).toBe(409);
    const rename = await client(ctx.app, aman.token).patch(`/api/trips/${tripId}/members/${nehaId}`, { displayName: 'N', version: 0 });
    expect(rename.status).toBe(400);

    const back = await invite(aman, tripId, neha);
    expect(back.status).toBe(201);
    const accepted = await accept(neha, invitationIdFor(back.body, neha.userId));
    expect(accepted.status).toBe(201);
    expect(accepted.body).toEqual({ tripId, memberId: nehaId });
    const view: TripSnapshot = (await client(ctx.app, neha.token).get(`/api/trips/${tripId}`)).body;
    expect(view.members.find((m) => m.id === nehaId)?.exitedAt).toBeNull();
    expect(view.activity[0].message).toBe('Neha accepted the invite and came back');
  });

  it('lets someone who exited come back with the join code', async () => {
    const { aman, neha, tripId, adminId, nehaId } = await owingParty();
    await settle(neha, tripId, nehaId, adminId);
    await client(ctx.app, neha.token).post(`/api/trips/${tripId}/exit`);
    const view: TripSnapshot = (await client(ctx.app, aman.token).get(`/api/trips/${tripId}`)).body;
    const rejoined = await client(ctx.app, neha.token).post(`/api/join/${view.trip.joinCode}`, { activeFrom: dayStart(1) });
    expect(rejoined.status).toBe(201);
    expect(rejoined.body).toEqual({ tripId, memberId: nehaId });
    expect((await client(ctx.app, neha.token).get(`/api/trips/${tripId}`)).status).toBe(200);
  });

  it('keeps one admin on the trip', async () => {
    const { aman, tripId, neha, adminId, nehaId } = await owingParty();
    await settle(neha, tripId, nehaId, adminId);
    const lastAdmin = await client(ctx.app, aman.token).post(`/api/trips/${tripId}/exit`);
    expect(lastAdmin.status).toBe(400);
    expect(errorOf(lastAdmin.body).message).toBe('A trip needs at least one admin. Make someone else an admin first.');
    const solo = await account(ctx, 'Solo');
    const own = await createTrip(solo);
    const alone = await client(ctx.app, solo.token).post(`/api/trips/${own.trip.id}/exit`);
    expect(alone.status).toBe(400);
    expect(errorOf(alone.body).message).toBe(
      'You are the only person on this trip with an account. Delete the trip instead once everyone is settled.',
    );
    const view: TripSnapshot = (await client(ctx.app, aman.token).get(`/api/trips/${tripId}`)).body;
    const version = view.members.find((m) => m.id === nehaId)?.version;
    const promoted = await client(ctx.app, aman.token).patch(`/api/trips/${tripId}/members/${nehaId}`, { role: 'ADMIN', version });
    expect(promoted.status).toBe(200);
    expect((await client(ctx.app, aman.token).post(`/api/trips/${tripId}/exit`)).status).toBe(200);
    const rows = await ctx.container.db
      .select({ exitedAt: members.exitedAt })
      .from(members)
      .where(and(eq(members.tripId, tripId), eq(members.id, adminId)));
    expect(rows[0]?.exitedAt).not.toBeNull();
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
    expect(errorOf(res.body).message).toBe(`That email belongs to @${neha.username}. Invite them from search instead.`);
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
      deleteMode: 'EXIT',
      canDelete: false,
      deleteBlockedReason: `You still owe ${formatMoney(50000, 'INR')}. Settle up before exiting this trip.`,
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
    expect((await notificationsOf(neha)).items[0]).toMatchObject({
      type: 'TRIP_DELETED',
      tripId: null,
      tripName: 'Goa Getaway',
      actorName: 'Aman',
    });
  });

  it('exits the trip for a member, and only once they are square', async () => {
    const { aman, neha, tripId, adminId, nehaId } = await owingParty();
    const owing = await client(ctx.app, neha.token).delete(`/api/trips/${tripId}`);
    expect(owing.status).toBe(409);
    expect(errorOf(owing.body).message).toBe(`You still owe ${formatMoney(50000, 'INR')}. Settle up before exiting this trip.`);

    await client(ctx.app, neha.token).post(`/api/trips/${tripId}/transfers`, {
      fromMemberId: nehaId,
      toMemberId: adminId,
      amountMinor: 50000,
      method: 'CASH',
    });
    const hidden = await client(ctx.app, neha.token).delete(`/api/trips/${tripId}`);
    expect(hidden.body).toEqual({ tripId, mode: 'EXITED' });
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
