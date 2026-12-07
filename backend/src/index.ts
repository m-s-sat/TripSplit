import { existsSync } from 'node:fs';
import { loadConfig } from './config';
import { AppServer } from './server';

if (existsSync('.env')) process.loadEnvFile('.env');

const config = loadConfig();
const server = await AppServer.start(config);
console.log(`TripSplit API listening on port ${server.port} using ${server.database.driver}`);

let closing = false;
async function shutdown(signal: string): Promise<void> {
  if (closing) return;
  closing = true;
  console.log(`${signal} received, shutting down`);
  const force = setTimeout(() => process.exit(1), 8000);
  force.unref();
  await server.close();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
