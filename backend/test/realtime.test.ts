import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  PresenceEvent,
  ServerToClientEvents,
  TripChangedEvent,
  TripSnapshot,
  WatchAck,
} from '@tripsplit/shared';
import { AppServer } from '../src/server';
import { at, client, config, guest, tripInput } from './helpers';

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let server: AppServer;
let url: string;
const sockets: ClientSocket[] = [];

function connect(token: string): Promise<ClientSocket> {
  const socket: ClientSocket = io(url, { auth: { token }, transports: ['websocket'], forceNew: true });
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
  server = await AppServer.start({ ...config, port: 0 });
  url = `http://localhost:${server.port}`;
});

afterAll(async () => {
  for (const socket of sockets) socket.disconnect();
  await server.close();
});

describe('realtime', () => {
  it('rejects sockets without a valid token', async () => {
    await expect(connect('bad-token')).rejects.toThrow();
  });

  it('pushes changes and presence to everyone watching the trip', async () => {
    const aman = await guest(server.app, 'Aman');
    const riya = await guest(server.app, 'Riya');
    const outsider = await guest(server.app, 'Outsider');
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
});
