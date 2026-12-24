export const API_BASE = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '').replace(/\/$/, '');
const AUTH_TOKEN_KEY = 'hash3_auth_token_v1';
const CACHED_USER_KEY = 'hash3_cached_user_v1';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

function readStoredToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

let memoryToken: string | null = readStoredToken();

export function setAuthToken(token: string | null) {
  memoryToken = token;
  try {
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
    else localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getAuthToken(): string | null {
  if (!memoryToken) memoryToken = readStoredToken();
  return memoryToken;
}

export function saveCachedUser<T>(user: T | null) {
  try {
    if (user) localStorage.setItem(CACHED_USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(CACHED_USER_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function readCachedUser<T>(): T | null {
  try {
    const raw = localStorage.getItem(CACHED_USER_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/media/') && API_BASE) {
    return `${API_BASE}${trimmed}`;
  }
  return trimmed;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      (data as { error?: string }).error || `Request failed (${res.status})`,
      res.status
    );
  }
  return data as T;
}

export function createRealtimeSocket(token: string): WebSocket | null {
  try {
    const parsedBase = API_BASE ? new URL(API_BASE) : null;
    const isSecure = parsedBase
      ? parsedBase.protocol === 'https:'
      : window.location.protocol === 'https:';
    const proto = isSecure ? 'wss:' : 'ws:';
    const baseHost = parsedBase ? parsedBase.host : window.location.host;
    return new WebSocket(`${proto}//${baseHost}/ws?token=${encodeURIComponent(token)}`);
  } catch {
    return null;
  }
}
