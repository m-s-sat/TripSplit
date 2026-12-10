import { vi } from 'vitest';
import { ApiError } from '@/lib/api';

export interface Call {
  url: string;
  init: RequestInit;
}

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

export function stubFetch(respond: (call: Call) => Response | Promise<Response>): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const call = { url, init };
    calls.push(call);
    return respond(call);
  });
  return calls;
}

export function headersOf(call: Call): Record<string, string> {
  const headers = call.init.headers;
  if (!headers || headers instanceof Headers || Array.isArray(headers)) throw new Error('expected plain headers');
  return headers;
}

export async function rejection(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error('expected the request to fail');
}

export function routeOf(call: Call, base: string): string {
  return `${call.init.method} ${call.url.slice(base.length)}`;
}
