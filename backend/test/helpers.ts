import type { Express } from 'express';
import request from 'supertest';
import { dateOfDay, startOfLocalDay, zonedTimeToIso, type AuthResponse } from '@tripsplit/shared';
import { createApp } from '../src/app';
import { testConfig } from '../src/config';
import { Container } from '../src/container';
import { openDatabase, type Database } from '../src/db/client';

export const config = testConfig();
export const START = '2026-12-12';
export const END = '2026-12-17';
export const TZ = 'Asia/Kolkata';

export const dayStart = (day: number) => startOfLocalDay(dateOfDay(START, day), TZ);
export const at = (day: number, time = '12:00') => zonedTimeToIso(dateOfDay(START, day), time, TZ);

export interface TestContext {
  app: Express;
  database: Database;
  container: Container;
}

export async function setup(): Promise<TestContext> {
  const database = await openDatabase({ databaseUrl: null, pgliteDir: null });
  const container = new Container(database.db, config);
  return { app: createApp(container), database, container };
}

export function client(app: Express, token?: string) {
  const auth = (test: request.Test) => (token ? test.set('Authorization', `Bearer ${token}`) : test);
  return {
    get: (url: string) => auth(request(app).get(url)),
    post: (url: string, body: object = {}) => auth(request(app).post(url)).send(body),
    patch: (url: string, body: object = {}) => auth(request(app).patch(url)).send(body),
    put: (url: string, body: object = {}) => auth(request(app).put(url)).send(body),
    delete: (url: string) => auth(request(app).delete(url)),
  };
}

export async function guest(app: Express, name: string): Promise<AuthResponse> {
  const res = await client(app).post('/api/auth/guest', { name });
  if (res.status !== 201) throw new Error(`guest failed: ${res.status}`);
  const body: AuthResponse = res.body;
  return body;
}

export function tripInput(name = 'Goa Getaway') {
  return {
    name,
    originLabel: 'Mumbai',
    destinationLabel: 'Goa',
    startDate: START,
    endDate: END,
    currency: 'INR',
    timezone: TZ,
  };
}
