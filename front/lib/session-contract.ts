export const SESSION_KEY = 'prueba-upc.session';
export const SESSION_EVENT = 'prueba-upc:session';

export type SessionRole = 'admin' | 'manager';

export type Session = {
  accessToken: string;
  username: string;
  role: SessionRole;
  expiresAt: Date;
};

export type StoredValue = { accessToken?: unknown };
export type TokenClaims = { username?: unknown; role?: unknown; exp?: unknown };

export function isSessionRole(value: unknown): value is SessionRole {
  return value === 'admin' || value === 'manager';
}
