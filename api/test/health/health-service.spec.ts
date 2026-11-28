import { describe, expect, it, vi } from 'vitest';
import { HealthService } from '../../src/health/health.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

function serviceWith(
  query: () => Promise<unknown>,
): HealthService {
  const prisma = { $queryRaw: vi.fn(query) } as unknown as PrismaService;
  return new HealthService(prisma);
}

describe('HealthService', () => {
  it('informa la base arriba cuando la consulta responde', async () => {
    const health = serviceWith(async () => [{ '?column?': 1 }]);

    await expect(health.check()).resolves.toEqual({
      status: 'ok',
      database: 'up',
    });
  });

  it('informa la base abajo cuando la consulta falla', async () => {
    const health = serviceWith(async () => {
      throw new Error('connection refused');
    });

    await expect(health.check()).resolves.toEqual({
      status: 'error',
      database: 'down',
    });
  });
});
