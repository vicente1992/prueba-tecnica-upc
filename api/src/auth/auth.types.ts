import type { Role } from '../generated/prisma/client';

export type SessionUser = {
  id: number;
  username: string;
  role: Role;
};

export type AccessTokenClaims = {
  sub: number;
  username: string;
  role: Role;
};
