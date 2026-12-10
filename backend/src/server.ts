import { createServer, type Server } from 'node:http';
import type { Express } from 'express';
import { TRIP_RETENTION_DAYS } from '@tripsplit/shared';
import { createApp } from './app';
import type { AppConfig } from './config';
import { Container } from './container';
import { openDatabase, type Database } from './db/client';
import { createInfrastructure, type Infrastructure } from './infra';

export interface StartOptions {
  database?: Database;
  infra?: Infrastructure;
}

const HOUR_MS = 60 * 60_000;
const RETENTION_LOCK = 'lock:retention';
const RETENTION_LOCK_SECONDS = 50 * 60;

export class AppServer {
  private sweepTimer: NodeJS.Timeout | null = null;

  private constructor(
    readonly container: Container,
    readonly app: Express,
    readonly http: Server,
    readonly database: Database,
  ) {}

  static async start(config: AppConfig, options: StartOptions = {}): Promise<AppServer> {
    const db = options.database ?? (await openDatabase({ databaseUrl: config.databaseUrl, pgliteDir: config.pgliteDir }));
    const infra = options.infra ?? createInfrastructure(config);
    const container = new Container(db.db, config, infra);
    await container.usernames.load();
    const app = createApp(container);
    const http = createServer(app);
    container.hub.attach(http, config.corsOrigins);
    const server = new AppServer(container, app, http, db);
    server.scheduleSweeps();
    await new Promise<void>((resolve) => http.listen(config.port, resolve));
    return server;
  }

  get port(): number {
    const address = this.http.address();
    return address !== null && typeof address === 'object' ? address.port : this.container.config.port;
  }

  async close(): Promise<void> {
    if (this.sweepTimer) clearInterval(this.sweepTimer);
    await this.container.hub.close();
    await new Promise<void>((resolve) => this.http.close(() => resolve()));
    await this.container.infra.store.close();
    await this.database.close();
  }

  private scheduleSweeps(): void {
    const sweep = async () => {
      await this.cleanupDemos();
      await this.applyRetention();
    };
    this.sweepTimer = setInterval(() => void sweep(), HOUR_MS);
    this.sweepTimer.unref();
    void sweep();
  }

  private async cleanupDemos(): Promise<void> {
    try {
      const removed = await this.container.demo.cleanup(this.container.config.demoTtlHours);
      if (removed > 0) console.log(`Removed ${removed} idle demo trip(s)`);
    } catch (error) {
      console.error('Demo cleanup failed', error);
    }
  }

  private async applyRetention(): Promise<void> {
    try {
      const store = this.container.infra.store;
      if (!(await store.set(RETENTION_LOCK, String(process.pid), { ttlSeconds: RETENTION_LOCK_SECONDS, onlyIfAbsent: true }))) return;
      const removed = await this.container.retention.sweep();
      if (removed > 0) console.log(`Removed ${removed} trip(s) past the ${TRIP_RETENTION_DAYS} day retention window`);
    } catch (error) {
      console.error('Retention sweep failed', error);
    }
  }
}
