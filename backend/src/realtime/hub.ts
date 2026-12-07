import type { Server as HttpServer } from 'node:http';
import { and, eq } from 'drizzle-orm';
import { Server, type Socket } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents, TripChangedEvent } from '@tripsplit/shared';
import type { TokenService } from '../core/auth';
import type { Db } from '../db/client';
import { members } from '../db/schema';
import type { TripChange } from '../services/types';

interface SocketData {
  userId: string;
  watching: Map<string, string>;
}

type TripServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type TripSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export class RealtimeHub {
  private io: TripServer | null = null;
  private readonly presence = new Map<string, Map<string, number>>();

  constructor(
    private readonly db: Db,
    private readonly tokens: TokenService,
  ) {}

  static room(tripId: string): string {
    return `trip:${tripId}`;
  }

  attach(httpServer: HttpServer, corsOrigins: string[] | null): TripServer {
    const io: TripServer = new Server(httpServer, { cors: { origin: corsOrigins ?? true }, serveClient: false });
    io.use((socket, next) => {
      const auth: unknown = socket.handshake.auth;
      const token = isRecord(auth) && typeof auth.token === 'string' ? auth.token : null;
      const userId = token ? this.tokens.verify(token) : null;
      if (!userId) {
        next(new Error('unauthorized'));
        return;
      }
      socket.data.userId = userId;
      socket.data.watching = new Map();
      next();
    });
    io.on('connection', (socket) => this.onConnection(socket));
    this.io = io;
    return io;
  }

  notify(change: TripChange): void {
    const event: TripChangedEvent = {
      tripId: change.tripId,
      type: change.type,
      actorMemberId: change.actorMemberId,
      at: new Date().toISOString(),
    };
    this.io?.to(RealtimeHub.room(change.tripId)).emit('trip:changed', event);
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
          .where(and(eq(members.tripId, tripId), eq(members.userId, socket.data.userId)));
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
