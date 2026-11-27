import bcrypt from 'bcryptjs';
import { Role, type PrismaClient } from '../generated/prisma/client';

const BCRYPT_COST = 10;

const SEED_USERS: ReadonlyArray<{
  username: string;
  password: string;
  role: Role;
}> = [
  { username: 'admin@prueba.local', password: 'Admin123!', role: Role.admin },
  {
    username: 'manager@prueba.local',
    password: 'Manager123!',
    role: Role.manager,
  },
];

export type SeedResult = {
  created: string[];
  kept: string[];
};

export async function seedUsers(prisma: PrismaClient): Promise<SeedResult> {
  const existing = await prisma.user.findMany({
    where: { username: { in: SEED_USERS.map((user) => user.username) } },
    select: { username: true },
  });
  const existingNames = new Set(existing.map((user) => user.username));

  for (const user of SEED_USERS) {
    const passwordHash = await bcrypt.hash(user.password, BCRYPT_COST);

    await prisma.user.upsert({
      where: { username: user.username },
      update: {},
      create: {
        username: user.username,
        passwordHash,
        role: user.role,
      },
    });
  }

  return {
    created: SEED_USERS.map((user) => user.username).filter(
      (username) => !existingNames.has(username),
    ),
    kept: [...existingNames],
  };
}
