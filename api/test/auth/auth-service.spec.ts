import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { describe, expect, it } from 'vitest';
import { AuthService } from '../../src/auth/auth.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

const SECRET = 'secreto-de-prueba';
const HASH = bcrypt.hashSync('Admin123!', 10);

function serviceWith(user: unknown, secret = SECRET): AuthService {
  const prisma = {
    user: {
      findUnique: async () => user,
    },
  } as unknown as PrismaService;

  return new AuthService(prisma, new JwtService({ secret }));
}

describe('AuthService', () => {
  it('emite una credencial con el rol del usuario', async () => {
    const service = serviceWith({
      id: 7,
      username: 'admin@prueba.local',
      passwordHash: HASH,
      role: 'admin',
    });

    const { accessToken } = await service.login({
      username: 'admin@prueba.local',
      password: 'Admin123!',
    });

    const claims = await new JwtService({ secret: SECRET }).verifyAsync(accessToken);
    expect(claims).toMatchObject({ sub: 7, username: 'admin@prueba.local', role: 'admin' });
  });

  it('rechaza una contraseña incorrecta con el error genérico', async () => {
    const service = serviceWith({
      id: 7,
      username: 'admin@prueba.local',
      passwordHash: HASH,
      role: 'admin',
    });

    await expect(
      service.login({ username: 'admin@prueba.local', password: 'incorrecta' }),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('rechaza un usuario inexistente con el mismo error genérico', async () => {
    const service = serviceWith(null);

    const error = await service
      .login({ username: 'nadie@prueba.local', password: 'Admin123!' })
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({ status: 401 });
    expect(JSON.stringify(error)).toBe(
      JSON.stringify(
        await service
          .login({ username: 'nadie@prueba.local', password: 'otra' })
          .catch((caught: unknown) => caught),
      ),
    );
  });

  it('nunca devuelve el hash almacenado', async () => {
    const service = serviceWith({
      id: 7,
      username: 'admin@prueba.local',
      passwordHash: HASH,
      role: 'admin',
    });

    const result = await service.login({
      username: 'admin@prueba.local',
      password: 'Admin123!',
    });

    expect(JSON.stringify(result)).not.toContain(HASH);
    expect(JSON.stringify(result)).not.toContain('passwordHash');
  });
});
