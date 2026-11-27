import 'dotenv/config';

import path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { loadCatalog } from '../../src/catalog/load/catalog-loader';
import { PrismaClient, Role } from '../../src/generated/prisma/client';

jest.setTimeout(120_000);

const CSV_PATH = path.resolve(process.cwd(), '../data/productos.csv');
const EXPECTED_REJECTED_LINES = [32, 39, 45, 81, 86, 91, 101, 106, 116];

const connectionString = process.env.DATABASE_URL as string;
if (!connectionString) {
  throw new Error('DATABASE_URL no está definida: revisá api/.env');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('carga inicial del catálogo', () => {
  it('contabiliza las 120 filas y deja el catálogo limpio', async () => {
    const summary = await loadCatalog(prisma, CSV_PATH);

    expect(summary.rows).toEqual({
      total: 120,
      loaded: 109,
      rejected: 9,
      duplicate: 2,
    });
    expect(summary.catalog).toEqual({
      categories: 5,
      subcategories: 17,
      products: 109,
    });
    expect(summary.rejections.map((rejection) => rejection.line).sort((a, b) => a - b)).toEqual(
      EXPECTED_REJECTED_LINES,
    );
  });

  it('registra toda fila del archivo en import_rows', async () => {
    const rows = await prisma.importRow.findMany({
      select: { lineNumber: true, status: true },
    });

    expect(rows).toHaveLength(120);
    expect(rows.filter((row) => row.status === 'loaded')).toHaveLength(109);
    expect(rows.filter((row) => row.status === 'rejected')).toHaveLength(9);
    expect(rows.filter((row) => row.status === 'duplicate')).toHaveLength(2);
  });

  it('conserva el cero inicial del UPC como texto de 12 caracteres', async () => {
    const product = await prisma.product.findUnique({
      where: { upcCode: '010433218194' },
      select: { upcCode: true },
    });

    expect(product?.upcCode).toBe('010433218194');
    expect(product?.upcCode).toHaveLength(12);
  });

  it('no deja productos huérfanos', async () => {
    const orphans = await prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*)::bigint AS count
      FROM products p
      LEFT JOIN subcategories s ON s.code = p.subcategory_code
      WHERE s.code IS NULL
    `;

    expect(Number(orphans[0].count)).toBe(0);
  });

  it('resuelve los UPC duplicados por la fecha de modificación más reciente', async () => {
    const [fromLine10, fromLine11] = await Promise.all([
      prisma.importRow.findUnique({
        where: { lineNumber: 10 },
        select: { status: true },
      }),
      prisma.importRow.findUnique({
        where: { lineNumber: 11 },
        select: { status: true },
      }),
    ]);

    expect(fromLine10?.status).toBe('duplicate');
    expect(fromLine11?.status).toBe('loaded');
  });

  it('no duplica nada en una segunda ejecución', async () => {
    const second = await loadCatalog(prisma, CSV_PATH);

    expect(second.rows).toEqual({
      total: 120,
      loaded: 109,
      rejected: 9,
      duplicate: 2,
    });
    expect(second.created).toEqual({
      categories: 0,
      subcategories: 0,
      products: 0,
    });
    expect(second.catalog).toEqual({
      categories: 5,
      subcategories: 17,
      products: 109,
    });
  });

  it('deja las cuentas de acceso con contraseña hasheada', async () => {
    const users = await prisma.user.findMany({
      where: {
        username: { in: ['admin@prueba.local', 'manager@prueba.local'] },
      },
      select: { username: true, passwordHash: true, role: true },
    });

    expect(users).toHaveLength(2);

    const admin = users.find((user) => user.username === 'admin@prueba.local');
    const manager = users.find(
      (user) => user.username === 'manager@prueba.local',
    );

    expect(admin?.role).toBe(Role.admin);
    expect(manager?.role).toBe(Role.manager);
    expect(admin?.passwordHash.startsWith('$2b$10$')).toBe(true);
    expect(admin?.passwordHash).not.toContain('Admin123!');
    expect(
      admin ? await bcrypt.compare('Admin123!', admin.passwordHash) : false,
    ).toBe(true);
    expect(
      manager
        ? await bcrypt.compare('Manager123!', manager.passwordHash)
        : false,
    ).toBe(true);
  });
});
