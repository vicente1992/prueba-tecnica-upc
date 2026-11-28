import {
  SESSION_EVENT,
  SESSION_KEY,
  isSessionRole,
  type Session,
  type StoredValue,
  type TokenClaims,
} from './session-contract';

export type { Session, SessionRole } from './session-contract';

function decodeBase64Url(segment: string): string {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padding = base64.length % 4 === 0 ? '' : '='.repeat(4 - (base64.length % 4));
  return atob(base64 + padding);
}

function readClaims(accessToken: string): TokenClaims | null {
  const segments = accessToken.split('.');
  if (segments.length !== 3) {
    return null;
  }
  try {
    return JSON.parse(decodeBase64Url(segments[1])) as TokenClaims;
  } catch {
    return null;
  }
}

export function deriveSession(accessToken: string): Session | null {
  const claims = readClaims(accessToken);
  if (!claims) {
    return null;
  }
  const { username, role, exp } = claims;
  if (typeof username !== 'string' || !isSessionRole(role) || typeof exp !== 'number') {
    return null;
  }
  return { accessToken, username, role, expiresAt: new Date(exp * 1000) };
}

function forget(): void {
  window.localStorage.removeItem(SESSION_KEY);
}

export function readSession(): Session | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const raw = window.localStorage.getItem(SESSION_KEY);
  if (!raw) {
    return null;
  }
  let stored: StoredValue;
  try {
    stored = JSON.parse(raw) as StoredValue;
  } catch {
    forget();
    return null;
  }
  const session = typeof stored.accessToken === 'string' ? deriveSession(stored.accessToken) : null;
  if (!session) {
    forget();
    return null;
  }
  return session;
}

export function saveSession(accessToken: string): Session | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const session = deriveSession(accessToken);
  if (!session) {
    return null;
  }
  window.localStorage.setItem(SESSION_KEY, JSON.stringify({ accessToken }));
  window.dispatchEvent(new Event(SESSION_EVENT));
  return session;
}

export function clearSession(): void {
  if (typeof window === 'undefined') {
    return;
  }
  forget();
  window.dispatchEvent(new Event(SESSION_EVENT));
}

export function onSessionChange(onChange: () => void): () => void {
  if (typeof window === 'undefined') {
    return () => undefined;
  }
  const handleStorage = (event: StorageEvent): void => {
    if (event.key === null || event.key === SESSION_KEY) {
      onChange();
    }
  };
  const handleLocal = (): void => onChange();
  window.addEventListener('storage', handleStorage);
  window.addEventListener(SESSION_EVENT, handleLocal);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(SESSION_EVENT, handleLocal);
  };
}
