import { apiError, classifyResponse, offlineError } from './api-errors';
import type { ApiResult, LoginResult } from './api-result-types';
import { clearSession, readSession, saveSession } from './session';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export type { ApiResult, LoginResult } from './api-result-types';

export async function login(username: string, password: string): Promise<LoginResult> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
  } catch {
    return { ok: false, error: offlineError() };
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    return { ok: false, error: classifyResponse(response.status, payload, false) ?? apiError('server-error') };
  }

  const accessToken = (payload as { accessToken?: unknown } | null)?.accessToken;
  if (typeof accessToken !== 'string') {
    return { ok: false, error: apiError('server-error') };
  }

  const session = saveSession(accessToken);
  if (!session) {
    return { ok: false, error: apiError('server-error') };
  }
  return { ok: true, session };
}

export async function authorizedFetch(path: string, init: RequestInit = {}): Promise<ApiResult> {
  const session = readSession();
  if (!session) {
    return { ok: false, error: apiError('session-expired') };
  }

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${session.accessToken}`);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    return { ok: false, error: offlineError() };
  }

  if (response.status === 401) {
    clearSession();
    return { ok: false, error: apiError('session-expired') };
  }

  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null);
    return { ok: false, error: classifyResponse(response.status, payload, true) ?? apiError('server-error') };
  }

  return { ok: true, response };
}
