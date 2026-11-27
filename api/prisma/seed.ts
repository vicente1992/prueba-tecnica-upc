import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { PrismaClient, Role } from '../src/generated/prisma/client';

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

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL no está definida: revisá api/.env');
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

/**
 * Idempotent seed: the two accounts required by the technical test.
 *
 * `update: {}` is deliberate. Re-running the load must not reset a password
 * that was already hashed and would never rewrite an audit-visible account.
 */
export async function seedUsers(prisma: PrismaClient): Promise<{
  created: string[];
  kept: string[];
}> {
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

async function main(): Promise<void> {
  const prisma = createClient();

  try {
    const result = await seedUsers(prisma);

    console.log('Seed de usuarios completado.');
    console.log(`  usuarios creados:      ${result.created.length}`);
    for (const username of result.created) {
      console.log(`    - ${username}`);
    }
    console.log(`  usuarios existentes:   ${result.kept.length}`);
    for (const username of result.kept) {
      console.log(`    - ${username}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

// Only run when executed directly (`tsx prisma/seed.ts`), not when the unit
// test imports `seedUsers`.
if (process.argv[1]?.endsWith('seed.ts')) {
  main().catch((error: unknown) => {
    console.error('El seed de usuarios falló:', error);
    process.exitCode = 1;
  });
}
