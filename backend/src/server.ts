import { createServer, type Server } from 'node:http';
import type { Express } from 'express';
import { createApp } from './app';
import type { AppConfig } from './config';
import { Container } from './container';
import { openDatabase, type Database } from './db/client';

export class AppServer {
  private sweepTimer: NodeJS.Timeout | null = null;

  private constructor(
    readonly container: Container,
    readonly app: Express,
    readonly http: Server,
    readonly database: Database,
  ) {}

  static async start(config: AppConfig, database?: Database): Promise<AppServer> {
    const db = database ?? (await openDatabase({ databaseUrl: config.databaseUrl, pgliteDir: config.pgliteDir }));
    const container = new Container(db.db, config);
    const app = createApp(container);
    const http = createServer(app);
    container.hub.attach(http, config.corsOrigins);
    const server = new AppServer(container, app, http, db);
    server.scheduleDemoCleanup();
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
    await this.database.close();
  }

  private scheduleDemoCleanup(): void {
    const sweep = async () => {
      try {
        const removed = await this.container.demo.cleanup(this.container.config.demoTtlHours);
        if (removed > 0) console.log(`Removed ${removed} idle demo trip(s)`);
      } catch (error) {
        console.error('Demo cleanup failed', error);
      }
    };
    this.sweepTimer = setInterval(() => void sweep(), 60 * 60_000);
    this.sweepTimer.unref();
    void sweep();
  }
}
