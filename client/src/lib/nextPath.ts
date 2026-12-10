export const DEFAULT_NEXT = '/';
export const AUTH_PAGES = ['/login', '/signup', '/forgot'] as const;
export type AuthPage = (typeof AUTH_PAGES)[number];

const MAX_NEXT_LENGTH = 512;
const FIRST_PRINTABLE = 0x20;
const DELETE_CHAR = 0x7f;

function hasControlCharacters(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < FIRST_PRINTABLE || code === DELETE_CHAR) return true;
  }
  return false;
}

function isAuthPage(path: string): boolean {
  return AUTH_PAGES.some((page) => path === page || path.startsWith(`${page}/`));
}

export function safeNext(value: string | null | undefined): string {
  if (!value || value.length > MAX_NEXT_LENGTH || hasControlCharacters(value)) return DEFAULT_NEXT;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return DEFAULT_NEXT;
  const path = value.split(/[?#]/)[0];
  return isAuthPage(path) ? DEFAULT_NEXT : value;
}

export function authHref(page: AuthPage, next: string, extra: Record<string, string | null | undefined> = {}): string {
  const params = new URLSearchParams();
  const target = safeNext(next);
  if (target !== DEFAULT_NEXT) params.set('next', target);
  for (const [key, value] of Object.entries(extra)) if (value) params.set(key, value);
  const query = params.toString();
  return query ? `${page}?${query}` : page;
}
