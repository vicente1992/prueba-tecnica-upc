import type { Role } from '../generated/prisma/client';

export type UserCredentials = {
  id: number;
  username: string;
  role: Role;
  passwordHash: string;
};
