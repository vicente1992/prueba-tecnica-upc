import 'dotenv/config';
import path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadCatalog } from '../../src/catalog/load/catalog-loader';
import {
  ProductWriteError,
  type ProductWriteActor,
} from '../../src/catalog/catalog-contract';
import { ProductsRepository } from '../../src/catalog/products.repository';
import { PrismaClient } from '../../src/generated/prisma/client';
import type { PrismaService } from '../../src/prisma/prisma.service';
import {
  LEADING_ZERO_UPC,
  productWriteBody,
  removeTestProducts,
  testUpc,
} from '../fixtures/product-write-fixtures';

const CSV_PATH = path.resolve(process.cwd(), '../data/productos.csv');
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const ADMIN_ACTOR: ProductWriteActor = { username: 'admin@prueba.local' };

const connectionString = process.env.DATABASE_URL as string;
if (!connectionString) {
  throw new Error('DATABASE_URL no está definida: revisá api/.env');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const products = new ProductsRepository(prisma as unknown as PrismaService);

async function captureError(promise: Promise<unknown>): Promise<unknown> {
  return promise.catch((error: unknown) => error);
}

beforeAll(async () => {
  await loadCatalog(prisma, CSV_PATH);
  await removeTestProducts(prisma);
});

afterAll(async () => {
  await removeTestProducts(prisma);
  await prisma.$disconnect();
});

describe('createProduct', () => {
  it('crea el producto con la auditoría del servidor y lo devuelve como detalle', async () => {
    const body = productWriteBody({
      upcCode: testUpc(1),
      upcDescription: 'Bebida energética 500 ml',
    });

    const product = await products.createProduct(body, ADMIN_ACTOR);

    expect(product.id).toBeGreaterThan(0);
    expect(product.upcCode).toBe(body.upcCode);
    expect(product.upcDescription).toBe(body.upcDescription);
    expect(product.categoryCode).toBe('BEB');
    expect(product.categoryName.length).toBeGreaterThan(0);
    expect(product.subcategoryCode).toBe('BEB-JUG');
    expect(product.subcategoryName.length).toBeGreaterThan(0);
    expect(product.addedBy).toBe(ADMIN_ACTOR.username);
    expect(product.modifiedBy).toBe(ADMIN_ACTOR.username);
    expect(product.dateAdded).toMatch(ISO_UTC);
    expect(product.updatedDate).toMatch(ISO_UTC);
    expect(Math.abs(Date.parse(product.dateAdded) - Date.now())).toBeLessThan(60_000);

    const stored = await prisma.product.findUnique({
      where: { upcCode: body.upcCode },
    });
    expect(stored).not.toBeNull();
    expect(stored!.subcategoryCode).toBe('BEB-JUG');
  });

  it('conserva el cero inicial del UPC como texto', async () => {
    const product = await products.createProduct(
      productWriteBody({ upcCode: LEADING_ZERO_UPC }),
      ADMIN_ACTOR,
    );

    expect(product.upcCode).toBe(LEADING_ZERO_UPC);
    expect(product.upcCode).toHaveLength(12);
    const stored = await prisma.product.findUnique({
      where: { upcCode: LEADING_ZERO_UPC },
    });
    expect(stored).not.toBeNull();
    expect(stored!.upcCode).toBe(LEADING_ZERO_UPC);
  });

  it('guarda la descripción vacía como null', async () => {
    const upcCode = testUpc(2);

    const product = await products.createProduct(
      { upcCode, upcDescription: '', categoryCode: 'BEB', subCategoryCode: 'BEB-JUG' },
      ADMIN_ACTOR,
    );

    expect(product.upcDescription).toBeNull();
  });

  it('normaliza los códigos de categoría y subcategoría', async () => {
    const product = await products.createProduct(
      {
        upcCode: testUpc(3),
        categoryCode: '  beb ',
        subCategoryCode: 'beb-jug',
      },
      ADMIN_ACTOR,
    );

    expect(product.categoryCode).toBe('BEB');
    expect(product.subcategoryCode).toBe('BEB-JUG');
  });

  it('rechaza una subcategoría inexistente', async () => {
    const before = await prisma.product.count();
    const failure = await captureError(
      products.createProduct(
        productWriteBody({ upcCode: testUpc(4), subCategoryCode: 'NO-EXISTE' }),
        ADMIN_ACTOR,
      ),
    );

    expect(failure).toBeInstanceOf(ProductWriteError);
    expect((failure as ProductWriteError).code).toBe('INVALID_CATEGORY_COMBINATION');
    expect(await prisma.product.count()).toBe(before);
  });

  it('rechaza una subcategoría que pertenece a otra categoría', async () => {
    const failure = await captureError(
      products.createProduct(
        productWriteBody({
          upcCode: testUpc(5),
          categoryCode: 'LIM',
          subCategoryCode: 'BEB-JUG',
        }),
        ADMIN_ACTOR,
      ),
    );

    expect(failure).toBeInstanceOf(ProductWriteError);
    expect((failure as ProductWriteError).code).toBe('INVALID_CATEGORY_COMBINATION');
  });

  it('rechaza un UPC ya registrado sin escribir una segunda fila', async () => {
    const upcCode = testUpc(6);
    await products.createProduct(productWriteBody({ upcCode }), ADMIN_ACTOR);
    const before = await prisma.product.count();

    const failure = await captureError(
      products.createProduct(
        productWriteBody({ upcCode, upcDescription: 'Otro' }),
        ADMIN_ACTOR,
      ),
    );

    expect(failure).toBeInstanceOf(ProductWriteError);
    expect((failure as ProductWriteError).code).toBe('UPC_ALREADY_EXISTS');
    expect(await prisma.product.count()).toBe(before);
  });
});

describe('updateProduct', () => {
  it('refresca updatedDate y modifiedBy y conserva la auditoría de alta', async () => {
    const upcCode = testUpc(7);
    const created = await products.createProduct(
      productWriteBody({ upcCode, upcDescription: 'Descripción original' }),
      ADMIN_ACTOR,
    );

    await new Promise((resolve) => setTimeout(resolve, 1100));

    const updated = await products.updateProduct(
      created.id,
      productWriteBody({ upcCode, upcDescription: 'Descripción actualizada' }),
      { username: 'editor@prueba.local' },
    );

    expect(updated.upcDescription).toBe('Descripción actualizada');
    expect(updated.dateAdded).toBe(created.dateAdded);
    expect(updated.addedBy).toBe(created.addedBy);
    expect(updated.modifiedBy).toBe('editor@prueba.local');
    expect(Date.parse(updated.updatedDate)).toBeGreaterThan(
      Date.parse(created.updatedDate),
    );
  });

  it('acepta el mismo UPC del producto editado', async () => {
    const upcCode = testUpc(8);
    const created = await products.createProduct(
      productWriteBody({ upcCode }),
      ADMIN_ACTOR,
    );

    const updated = await products.updateProduct(
      created.id,
      productWriteBody({ upcCode, upcDescription: 'Mismo UPC' }),
      ADMIN_ACTOR,
    );

    expect(updated.upcCode).toBe(upcCode);
    expect(updated.upcDescription).toBe('Mismo UPC');
  });

  it('rechaza un UPC que pertenece a otro producto', async () => {
    const otherUpc = testUpc(9);
    await products.createProduct(productWriteBody({ upcCode: otherUpc }), ADMIN_ACTOR);
    const created = await products.createProduct(
      productWriteBody({ upcCode: testUpc(10) }),
      ADMIN_ACTOR,
    );

    const failure = await captureError(
      products.updateProduct(
        created.id,
        productWriteBody({ upcCode: otherUpc }),
        ADMIN_ACTOR,
      ),
    );

    expect(failure).toBeInstanceOf(ProductWriteError);
    expect((failure as ProductWriteError).code).toBe('UPC_ALREADY_EXISTS');
  });

  it('rechaza un producto inexistente', async () => {
    const failure = await captureError(
      products.updateProduct(999_999, productWriteBody({ upcCode: testUpc(11) }), ADMIN_ACTOR),
    );

    expect(failure).toBeInstanceOf(ProductWriteError);
    expect((failure as ProductWriteError).code).toBe('PRODUCT_NOT_FOUND');
  });
});
