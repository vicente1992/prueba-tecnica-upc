import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { seedUsers } from '../src/users/seed-users';

export { seedUsers } from '../src/users/seed-users';

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL no está definida: revisá api/.env');
  }
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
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
