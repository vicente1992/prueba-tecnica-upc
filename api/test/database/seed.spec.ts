import bcrypt from 'bcryptjs';
import { seedUsers } from '../../prisma/seed';
import type { PrismaClient } from '../../src/generated/prisma/client';

type UpsertArgs = {
  where: { username: string };
  update: Record<string, never>;
  create: { username: string; passwordHash: string; role: string };
};

function createMockPrisma(existing: string[] = []) {
  const upsert = jest.fn().mockResolvedValue({});
  const findMany = jest
    .fn()
    .mockResolvedValue(existing.map((username) => ({ username })));

  const prisma = {
    user: { findMany, upsert },
  } as unknown as PrismaClient;

  return { prisma, upsert, findMany };
}

describe('seedUsers', () => {
  it('crea los dos usuarios de la prueba cuando la base está vacía', async () => {
    const { prisma, upsert } = createMockPrisma();

    const result = await seedUsers(prisma);

    expect(result.created).toEqual([
      'admin@prueba.local',
      'manager@prueba.local',
    ]);
    expect(result.kept).toEqual([]);
    expect(upsert).toHaveBeenCalledTimes(2);
  });

  it('guarda un hash verificable y nunca la contraseña en texto plano', async () => {
    const { prisma, upsert } = createMockPrisma();

    await seedUsers(prisma);

    const calls = upsert.mock.calls as unknown as [UpsertArgs][];
    const admin = calls
      .map(([args]) => args)
      .find((args) => args.where.username === 'admin@prueba.local');

    expect(admin).toBeDefined();
    expect(admin!.create.passwordHash).not.toBe('Admin123!');
    expect(admin!.create.passwordHash.startsWith('$2')).toBe(true);
    await expect(
      bcrypt.compare('Admin123!', admin!.create.passwordHash),
    ).resolves.toBe(true);
  });

  it('es idempotente: no modifica un usuario existente', async () => {
    const { prisma, upsert } = createMockPrisma([
      'admin@prueba.local',
      'manager@prueba.local',
    ]);

    const result = await seedUsers(prisma);

    expect(result.created).toEqual([]);
    expect(result.kept).toEqual([
      'admin@prueba.local',
      'manager@prueba.local',
    ]);

    const calls = upsert.mock.calls as unknown as [UpsertArgs][];
    for (const [args] of calls) {
      expect(args.update).toEqual({});
    }
  });

  it('asigna el rol correspondiente a cada cuenta', async () => {
    const { prisma, upsert } = createMockPrisma();

    await seedUsers(prisma);

    const calls = upsert.mock.calls as unknown as [UpsertArgs][];
    const roles = new Map(
      calls.map(([args]) => [args.where.username, args.create.role]),
    );

    expect(roles.get('admin@prueba.local')).toBe('admin');
    expect(roles.get('manager@prueba.local')).toBe('manager');
  });
});
