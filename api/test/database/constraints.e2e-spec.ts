import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/generated/prisma/client';

/**
 * These tests hit a real PostgreSQL from docker-compose: the invariants they
 * assert are enforced by the database (CHECK, UNIQUE, FK, NOT NULL, trigger),
 * so mocking would prove nothing.
 *
 * Requires `pnpm run db:migrate` against the compose database.
 */
describe('Restricciones del catálogo en PostgreSQL (e2e)', () => {
  const connectionString = process.env.DATABASE_URL;
  let prisma: PrismaClient;

  const TEST_CATEGORY = 'E2E';
  const TEST_SUBCATEGORY = 'E2E-SUB';
  const VALID_UPC = '010433218194';
  const DUPLICATE_UPC = '012345678905';

  async function expectSqlState(sql: string, state: string): Promise<void> {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch (error) {
      expect(String((error as Error).message)).toContain(state);
      return;
    }
    throw new Error(`Se esperaba un error de PostgreSQL ${state}`);
  }

  function insertProduct(upc: string, subcategory = TEST_SUBCATEGORY): string {
    return `INSERT INTO products (upc_code, upc_description, subcategory_code, added_by, modified_by)
            VALUES ('${upc}', 'producto de prueba', '${subcategory}', 'tester', 'tester')`;
  }

  beforeAll(async () => {
    if (!connectionString) {
      throw new Error('DATABASE_URL no está definida para las pruebas e2e');
    }

    prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString }),
    });

    await prisma.$executeRawUnsafe(
      `DELETE FROM products WHERE upc_code IN ('${VALID_UPC}', '${DUPLICATE_UPC}')`,
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO categories (code, name) VALUES ('${TEST_CATEGORY}', 'Categoría de prueba')
       ON CONFLICT (code) DO NOTHING`,
    );
    await prisma.$executeRawUnsafe(
      `INSERT INTO subcategories (code, name, category_code)
       VALUES ('${TEST_SUBCATEGORY}', 'Subcategoría de prueba', '${TEST_CATEGORY}')
       ON CONFLICT (code) DO NOTHING`,
    );
  });

  afterAll(async () => {
    // Products first: the FK is ON DELETE RESTRICT, so a leftover row from a
    // failed run would make the cleanup itself fail.
    await prisma.$executeRawUnsafe(
      `DELETE FROM products WHERE subcategory_code = '${TEST_SUBCATEGORY}'`,
    );
    await prisma.$executeRawUnsafe(
      `DELETE FROM subcategories WHERE code = '${TEST_SUBCATEGORY}'`,
    );
    await prisma.$executeRawUnsafe(
      `DELETE FROM categories WHERE code = '${TEST_CATEGORY}'`,
    );
    await prisma.$disconnect();
  });

  it('acepta un UPC de 12 dígitos y conserva el cero inicial', async () => {
    await expect(
      prisma.$executeRawUnsafe(insertProduct(VALID_UPC)),
    ).resolves.toBe(1);

    const rows = await prisma.$queryRawUnsafe<
      Array<{ upc_code: string }>
    >(`SELECT upc_code FROM products WHERE upc_code = '${VALID_UPC}'`);

    expect(rows).toHaveLength(1);
    expect(rows[0].upc_code).toBe(VALID_UPC);
    expect(rows[0].upc_code).toHaveLength(12);
  });

  it('rechaza un UPC de 11 dígitos con 23514 (CHECK)', async () => {
    await expectSqlState(insertProduct('12345678901'), '23514');
  });

  it('rechaza un UPC con letras con 23514 (CHECK)', async () => {
    await expectSqlState(insertProduct('32871O122691'), '23514');
  });

  it('rechaza un UPC duplicado con 23505 (UNIQUE)', async () => {
    await prisma.$executeRawUnsafe(insertProduct(DUPLICATE_UPC));
    await expectSqlState(insertProduct(DUPLICATE_UPC), '23505');
  });

  it('rechaza una subcategoría inexistente con 23503 (FK)', async () => {
    await expectSqlState(insertProduct('987654321098', 'NO-EXISTE'), '23503');
  });

  it('rechaza un producto sin added_by con 23502 (NOT NULL)', async () => {
    await expectSqlState(
      `INSERT INTO products (upc_code, upc_description, subcategory_code, modified_by)
       VALUES ('987654321099', 'sin autor', '${TEST_SUBCATEGORY}', 'tester')`,
      '23502',
    );
  });

  it('ignora la fecha enviada por el cliente y la asigna la base', async () => {
    await prisma.$executeRawUnsafe(
      `INSERT INTO products (upc_code, upc_description, subcategory_code, date_added, updated_date, added_by, modified_by)
       VALUES ('987654321097', 'fechas falseadas', '${TEST_SUBCATEGORY}',
               '2000-01-01T00:00:00Z', '2000-01-01T00:00:00Z', 'tester', 'tester')`,
    );

    const rows = await prisma.$queryRawUnsafe<Array<{ year: number }>>(
      `SELECT EXTRACT(YEAR FROM date_added)::int AS year FROM products WHERE upc_code = '987654321097'`,
    );

    expect(rows[0].year).toBeGreaterThan(2000);
    await prisma.$executeRawUnsafe(
      `DELETE FROM products WHERE upc_code = '987654321097'`,
    );
  });

  it('actualiza updated_date en un UPDATE que no menciona esa columna', async () => {
    await prisma.$executeRawUnsafe(insertProduct('987654321096'));

    const [before] = await prisma.$queryRawUnsafe<Array<{ updated: Date }>>(
      `SELECT updated_date AS updated FROM products WHERE upc_code = '987654321096'`,
    );

    await prisma.$executeRawUnsafe(`SELECT pg_sleep(1.1)`);
    await prisma.$executeRawUnsafe(
      `UPDATE products SET upc_description = 'otra descripción' WHERE upc_code = '987654321096'`,
    );

    const [after] = await prisma.$queryRawUnsafe<Array<{ updated: Date }>>(
      `SELECT updated_date AS updated FROM products WHERE upc_code = '987654321096'`,
    );

    expect(after.updated.getTime()).toBeGreaterThan(before.updated.getTime());

    await prisma.$executeRawUnsafe(
      `DELETE FROM products WHERE upc_code = '987654321096'`,
    );
  });
});
