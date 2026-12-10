import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import type {
  AccountTripEvent,
  ClientToServerEvents,
  NotificationEvent,
  PresenceEvent,
  ServerToClientEvents,
  SessionDto,
  SessionRevokedEvent,
  TripChangedEvent,
  TripSnapshot,
  WatchAck,
} from '@tripsplit/shared';
import { AppServer } from '../src/server';
import { account, at, client, config, dayStart, testInfrastructure, tripInput, type AccountContext, type TestClock } from './helpers';

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let server: AppServer;
let url: string;
let ctx: AccountContext;
let clock: TestClock;
const sockets: ClientSocket[] = [];

function connect(token: string): Promise<ClientSocket> {
  const socket: ClientSocket = io(url, { auth: { token }, transports: ['websocket'], forceNew: true, reconnection: false });
  sockets.push(socket);
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });
}

function watch(socket: ClientSocket, tripId: string): Promise<WatchAck> {
  return new Promise((resolve) => socket.emit('trip:watch', tripId, resolve));
}

function nextChange(socket: ClientSocket): Promise<TripChangedEvent> {
  return new Promise((resolve) => socket.once('trip:changed', resolve));
}

function nextPresence(socket: ClientSocket): Promise<PresenceEvent> {
  return new Promise((resolve) => socket.once('presence', resolve));
}

beforeAll(async () => {
  const parts = testInfrastructure();
  clock = parts.clock;
  server = await AppServer.start({ ...config, port: 0 }, { infra: parts.infra });
  url = `http://localhost:${server.port}`;
  ctx = { app: server.app, mailer: parts.mailer };
});

afterAll(async () => {
  for (const socket of sockets) socket.disconnect();
  await server.close();
});

describe('realtime', () => {
  it('rejects sockets without a valid token', async () => {
    await expect(connect('bad-token')).rejects.toThrow('unauthorized');
  });

  it('pushes changes and presence to everyone watching the trip', async () => {
    const aman = await account(ctx, 'Aman');
    const riya = await account(ctx, 'Riya');
    const outsider = await account(ctx, 'Outsider');
    const created = await client(server.app, aman.token).post('/api/trips', tripInput());
    const trip: TripSnapshot = created.body;
    await client(server.app, riya.token).post(`/api/join/${trip.trip.joinCode}`, { activeFrom: trip.members[0].periods[0].activeFrom });

    const amanSocket = await connect(aman.token);
    const riyaSocket = await connect(riya.token);
    const outsiderSocket = await connect(outsider.token);

    expect(await watch(amanSocket, trip.trip.id)).toEqual({ ok: true });
    const presence = nextPresence(amanSocket);
    expect(await watch(riyaSocket, trip.trip.id)).toEqual({ ok: true });
    expect((await presence).memberIds).toHaveLength(2);
    expect((await watch(outsiderSocket, trip.trip.id)).ok).toBe(false);

    const changed = nextChange(riyaSocket);
    await client(server.app, aman.token).post(`/api/trips/${trip.trip.id}/expenses`, {
      title: 'Fuel',
      amountMinor: 200000,
      category: 'TRANSPORT',
      occurredAt: at(1, '09:00'),
      paidByMemberId: trip.me.memberId,
      splitType: 'EQUAL',
      scope: 'ALL',
      participants: [],
    });
    const event = await changed;
    expect(event.type).toBe('EXPENSE_ADDED');
    expect(event.actorMemberId).toBe(trip.me.memberId);

    const left = nextPresence(amanSocket);
    riyaSocket.disconnect();
    expect((await left).memberIds).toEqual([trip.me.memberId]);
  });

  it('signs the first device out when the account signs in somewhere else', async () => {
    const neha = await account(ctx, 'Neha');
    const first = await connect(neha.token);
    const revoked = new Promise<SessionRevokedEvent>((resolve) => first.once('session:revoked', resolve));
    const dropped = new Promise<string>((resolve) => first.once('disconnect', resolve));

    const login = await client(server.app).post('/api/auth/login', { identifier: neha.username, password: neha.password });
    expect(login.status).toBe(200);
    const session: SessionDto = login.body;

    expect((await revoked).reason).toBe('SIGNED_IN_ELSEWHERE');
    expect(await dropped).toBe('io server disconnect');
    expect(first.connected).toBe(false);

    const second = await connect(session.accessToken);
    expect(second.connected).toBe(true);
    await expect(connect(neha.token)).rejects.toThrow('session_revoked');
  });

  it('refuses an expired access token at the handshake', async () => {
    const dev = await account(ctx, 'Dev');
    clock.advance(16 * 60_000);
    await expect(connect(dev.token)).rejects.toThrow('token_expired');
  });

  it('asks a person before they join and tells both sides what happened', async () => {
    const aman = await account(ctx, 'Aman');
    const karan = await account(ctx, 'Karan');
    const created = await client(server.app, aman.token).post('/api/trips', tripInput('Spiti Loop'));
    const trip: TripSnapshot = created.body;
    const amanSocket = await connect(aman.token);
    const karanSocket = await connect(karan.token);
    expect(await watch(amanSocket, trip.trip.id)).toEqual({ ok: true });

    const invited = new Promise<NotificationEvent>((resolve) => karanSocket.once('notification:new', resolve));
    const sent = await client(server.app, aman.token).post(`/api/trips/${trip.trip.id}/invitations`, {
      userId: karan.userId,
      activeFrom: dayStart(1),
    });
    expect(sent.status).toBe(201);
    const invite = await invited;
    expect(invite.unread).toBe(1);
    expect(invite.notification).toMatchObject({ type: 'TRIP_INVITE', tripName: 'Spiti Loop', actorName: 'Aman' });
    expect((await watch(karanSocket, trip.trip.id)).ok).toBe(false);

    const invitationId = invite.notification.invitation?.id ?? '';
    const added = new Promise<AccountTripEvent>((resolve) => karanSocket.once('account:trip', resolve));
    const accepted = new Promise<NotificationEvent>((resolve) => amanSocket.once('notification:new', resolve));
    const joined = nextChange(amanSocket);
    expect((await client(server.app, karan.token).post(`/api/invitations/${invitationId}/accept`)).status).toBe(201);
    expect(await added).toEqual({ tripId: trip.trip.id, tripName: 'Spiti Loop', change: 'ADDED', byName: 'Aman' });
    expect((await accepted).notification).toMatchObject({ type: 'INVITE_ACCEPTED', actorName: 'Karan' });
    expect((await joined).type).toBe('MEMBER_JOINED');
    expect(await watch(karanSocket, trip.trip.id)).toEqual({ ok: true });

    const exited = new Promise<AccountTripEvent>((resolve) => karanSocket.once('account:trip', resolve));
    const told = new Promise<NotificationEvent>((resolve) => amanSocket.once('notification:new', resolve));
    const presence = nextPresence(amanSocket);
    expect((await client(server.app, karan.token).post(`/api/trips/${trip.trip.id}/exit`)).status).toBe(200);
    expect(await exited).toEqual({ tripId: trip.trip.id, tripName: 'Spiti Loop', change: 'EXITED', byName: null });
    expect((await told).notification).toMatchObject({ type: 'MEMBER_EXITED', actorName: 'Karan' });
    expect((await presence).memberIds).toEqual([trip.me.memberId]);
    expect((await watch(karanSocket, trip.trip.id)).ok).toBe(false);

    const read = new Promise<{ unread: number }>((resolve) => amanSocket.once('notification:sync', resolve));
    expect((await client(server.app, aman.token).post('/api/notifications/read-all')).body).toEqual({ unread: 0 });
    expect(await read).toEqual({ unread: 0 });

    const removed = new Promise<AccountTripEvent>((resolve) => amanSocket.once('account:trip', resolve));
    expect((await client(server.app, aman.token).delete(`/api/trips/${trip.trip.id}`)).status).toBe(200);
    expect(await removed).toEqual({ tripId: trip.trip.id, tripName: 'Spiti Loop', change: 'DELETED', byName: 'Aman' });
  });
});
