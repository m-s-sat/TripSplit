'use client';

import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@tripsplit/shared';
import { API_URL } from './config';

export type TripSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

class RealtimeClient {
  private socket: TripSocket | null = null;
  private token: string | null = null;

  connect(token: string): TripSocket {
    if (this.socket && this.token === token) return this.socket;
    this.disconnect();
    const socket: TripSocket = io(API_URL, { auth: { token }, transports: ['websocket', 'polling'], reconnectionDelayMax: 8000 });
    this.socket = socket;
    this.token = token;
    return socket;
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket = null;
    this.token = null;
  }
}

export const realtime = new RealtimeClient();
