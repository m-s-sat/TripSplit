import type { Server as HttpServer } from 'node:http';
import { and, eq, isNull } from 'drizzle-orm';
import { Server, type Socket } from 'socket.io';
import type {
  AccountTripEvent,
  ClientToServerEvents,
  NotificationEvent,
  NotificationSyncEvent,
  ServerToClientEvents,
  SessionRevokeReason,
  TripChangedEvent,
} from '@tripsplit/shared';
import type { Db } from '../db/client';
import { members } from '../db/schema';
import type { AccessGate, AuthFailure } from '../services/access-gate';
import type { SessionRevoker } from '../services/session.service';
import type { NotificationSink, TripSignal } from '../services/types';

interface SocketData {
  userId: string;
  version: number | null;
  watching: Map<string, string>;
}

type TripServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type TripSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

const HANDSHAKE_ERRORS: Record<AuthFailure, string> = {
  TOKEN_EXPIRED: 'token_expired',
  SESSION_REVOKED: 'session_revoked',
  UNAUTHORIZED: 'unauthorized',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export class RealtimeHub implements SessionRevoker, NotificationSink {
  private io: TripServer | null = null;
  private readonly presence = new Map<string, Map<string, number>>();

  constructor(
    private readonly db: Db,
    private readonly gate: AccessGate,
  ) {}

  static room(tripId: string): string {
    return `trip:${tripId}`;
  }

  static userRoom(userId: string): string {
    return `user:${userId}`;
  }

  attach(httpServer: HttpServer, corsOrigins: string[] | null): TripServer {
    const io: TripServer = new Server(httpServer, { cors: { origin: corsOrigins ?? true }, serveClient: false });
    io.use((socket, next) => {
      const auth: unknown = socket.handshake.auth;
      const token = isRecord(auth) && typeof auth.token === 'string' && auth.token.length > 0 ? auth.token : null;
      if (!token) {
        next(new Error(HANDSHAKE_ERRORS.UNAUTHORIZED));
        return;
      }
      this.gate.check(token).then(
        (result) => {
          if (!result.ok) {
            next(new Error(HANDSHAKE_ERRORS[result.error]));
            return;
          }
          socket.data.userId = result.userId;
          socket.data.version = result.version;
          socket.data.watching = new Map();
          next();
        },
        () => next(new Error(HANDSHAKE_ERRORS.UNAUTHORIZED)),
      );
    });
    io.on('connection', (socket) => this.onConnection(socket));
    this.io = io;
    return io;
  }

  notify(change: TripSignal): void {
    const event: TripChangedEvent = {
      tripId: change.tripId,
      type: change.type,
      actorMemberId: change.actorMemberId,
      at: new Date().toISOString(),
    };
    this.io?.to(RealtimeHub.room(change.tripId)).emit('trip:changed', event);
  }

  notifyUser(userId: string, event: AccountTripEvent): void {
    this.io?.to(RealtimeHub.userRoom(userId)).emit('account:trip', event);
  }

  pushNotification(userId: string, event: NotificationEvent): void {
    this.io?.to(RealtimeHub.userRoom(userId)).emit('notification:new', event);
  }

  syncNotifications(userId: string, event: NotificationSyncEvent): void {
    this.io?.to(RealtimeHub.userRoom(userId)).emit('notification:sync', event);
  }

  async removeFromTrip(userId: string, tripId: string): Promise<void> {
    const io = this.io;
    if (!io) return;
    const sockets = await io.in(RealtimeHub.userRoom(userId)).fetchSockets();
    for (const socket of sockets) {
      const memberId = socket.data.watching.get(tripId);
      if (!memberId) continue;
      socket.data.watching.delete(tripId);
      socket.leave(RealtimeHub.room(tripId));
      this.removePresence(tripId, memberId);
    }
  }

  async revokeUser(userId: string, keepVersion: number | null, reason: SessionRevokeReason): Promise<void> {
    const io = this.io;
    if (!io) return;
    const sockets = await io.in(RealtimeHub.userRoom(userId)).fetchSockets();
    const at = new Date().toISOString();
    for (const socket of sockets) {
      if (keepVersion !== null && socket.data.version === keepVersion) continue;
      socket.emit('session:revoked', { reason, at });
      socket.disconnect(true);
    }
  }

  onlineMembers(tripId: string): string[] {
    return [...(this.presence.get(tripId)?.keys() ?? [])];
  }

  async close(): Promise<void> {
    if (!this.io) return;
    await this.io.close();
    this.io = null;
  }

  private onConnection(socket: TripSocket): void {
    void socket.join(RealtimeHub.userRoom(socket.data.userId));

    socket.on('trip:watch', async (tripId, ack) => {
      const reply = typeof ack === 'function' ? ack : () => undefined;
      if (typeof tripId !== 'string' || tripId.length === 0 || tripId.length > 64) {
        reply({ ok: false, error: 'Invalid trip' });
        return;
      }
      if (socket.data.watching.has(tripId)) {
        reply({ ok: true });
        return;
      }
      try {
        const [member] = await this.db
          .select({ id: members.id })
          .from(members)
          .where(and(eq(members.tripId, tripId), eq(members.userId, socket.data.userId), isNull(members.exitedAt)));
        if (!member) {
          reply({ ok: false, error: 'Not a member of this trip' });
          return;
        }
        socket.data.watching.set(tripId, member.id);
        await socket.join(RealtimeHub.room(tripId));
        this.addPresence(tripId, member.id);
        reply({ ok: true });
      } catch {
        reply({ ok: false, error: 'Could not watch this trip' });
      }
    });

    socket.on('trip:unwatch', (tripId) => {
      const memberId = socket.data.watching.get(tripId);
      if (!memberId) return;
      socket.data.watching.delete(tripId);
      void socket.leave(RealtimeHub.room(tripId));
      this.removePresence(tripId, memberId);
    });

    socket.on('disconnect', () => {
      for (const [tripId, memberId] of socket.data.watching) this.removePresence(tripId, memberId);
      socket.data.watching.clear();
    });
  }

  private addPresence(tripId: string, memberId: string): void {
    const counts = this.presence.get(tripId) ?? new Map<string, number>();
    counts.set(memberId, (counts.get(memberId) ?? 0) + 1);
    this.presence.set(tripId, counts);
    this.broadcastPresence(tripId);
  }

  private removePresence(tripId: string, memberId: string): void {
    const counts = this.presence.get(tripId);
    if (!counts) return;
    const next = (counts.get(memberId) ?? 0) - 1;
    if (next > 0) counts.set(memberId, next);
    else counts.delete(memberId);
    if (counts.size === 0) this.presence.delete(tripId);
    this.broadcastPresence(tripId);
  }

  private broadcastPresence(tripId: string): void {
    this.io?.to(RealtimeHub.room(tripId)).emit('presence', { tripId, memberIds: this.onlineMembers(tripId) });
  }
}
