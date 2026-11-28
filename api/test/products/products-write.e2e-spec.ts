import 'dotenv/config';
import path from 'node:path';
import request from 'supertest';
import type { Response, Test } from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadCatalog } from '../../src/catalog/load/catalog-loader';
import { createTestApp, type TestApp } from '../fixtures/test-app';
import { ADMIN, MANAGER, loginToken } from '../fixtures/tokens';
import {
  productWriteBody,
  removeTestProducts,
  testUpc,
  type ProductWriteBody,
} from '../fixtures/product-write-fixtures';

const CSV_PATH = path.resolve(process.cwd(), '../data/productos.csv');
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const INVALID_CREDENTIALS = {
  statusCode: 401,
  message: 'Credenciales inválidas',
  errorCode: 'INVALID_CREDENTIALS',
};
const FORBIDDEN = {
  statusCode: 403,
  message: 'No autorizado para esta operación',
  errorCode: 'FORBIDDEN',
};
const UPC_ALREADY_EXISTS = {
  statusCode: 409,
  message: 'El código UPC ya existe',
  errorCode: 'UPC_ALREADY_EXISTS',
};
const INVALID_CATEGORY_COMBINATION = {
  statusCode: 400,
  message: 'La subcategoría no pertenece a la categoría indicada',
  errorCode: 'INVALID_CATEGORY_COMBINATION',
};

let context: TestApp;
let adminToken: string;
let managerToken: string;

beforeAll(async () => {
  context = await createTestApp();
  await loadCatalog(context.prisma, CSV_PATH);
  await removeTestProducts(context.prisma);
  adminToken = await loginToken(context.app, ADMIN.username, ADMIN.password);
  managerToken = await loginToken(context.app, MANAGER.username, MANAGER.password);
});

afterAll(async () => {
  await removeTestProducts(context.prisma);
  await context.app.close();
});

function postProduct(body: ProductWriteBody, token = adminToken): Test {
  return request(context.app.getHttpServer())
    .post('/products')
    .set('Authorization', `Bearer ${token}`)
    .send(body);
}

function expectValidationMessage(response: Response, message: string): void {
  expect(response.status).toBe(400);
  expect(Array.isArray(response.body.message)).toBe(true);
  expect(response.body.message).toContain(message);
  expect(response.body.statusCode).toBe(400);
}

describe('POST /products', () => {
  it('crea el producto y responde 201 con el detalle', async () => {
    const body = productWriteBody({
      upcCode: testUpc(21),
      upcDescription: 'Bebida energética 500 ml',
    });

    const response = await postProduct(body).expect(201);

    expect(Object.keys(response.body).sort()).toEqual(
      [
        'addedBy',
        'categoryCode',
        'categoryName',
        'dateAdded',
        'id',
        'modifiedBy',
        'subcategoryCode',
        'subcategoryName',
        'upcCode',
        'upcDescription',
        'updatedDate',
      ].sort(),
    );
    expect(response.body.id).toBeGreaterThan(0);
    expect(response.body.upcCode).toBe(body.upcCode);
    expect(response.body.upcDescription).toBe(body.upcDescription);
    expect(response.body.categoryCode).toBe('BEB');
    expect(response.body.subcategoryCode).toBe('BEB-JUG');
    expect(response.body.addedBy).toBe(ADMIN.username);
    expect(response.body.modifiedBy).toBe(ADMIN.username);
    expect(response.body.dateAdded).toMatch(ISO_UTC);
    expect(response.body.updatedDate).toMatch(ISO_UTC);

    const list = await request(context.app.getHttpServer())
      .get('/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);
    expect(
      list.body.filter((product: { upcCode: string }) => product.upcCode === body.upcCode),
    ).toHaveLength(1);
  });

  it('ignora los campos de auditoría y el token enviados por el cliente', async () => {
    const body = productWriteBody({ upcCode: testUpc(22) });

    const response = await postProduct({
      ...body,
      addedBy: 'intruso@prueba.local',
      modifiedBy: 'intruso@prueba.local',
      dateAdded: '2000-01-01T00:00:00Z',
      updatedDate: '2000-01-01T00:00:00Z',
      token: 'token-falso',
    } as ProductWriteBody).expect(201);

    expect(response.body.addedBy).toBe(ADMIN.username);
    expect(response.body.modifiedBy).toBe(ADMIN.username);
    expect(response.body.dateAdded).not.toBe('2000-01-01T00:00:00Z');
    expect(response.body.updatedDate).not.toBe('2000-01-01T00:00:00Z');
    expect(response.body).not.toHaveProperty('token');
  });

  it('responde 400 nombrando upcCode cuando falta o tiene forma inválida', async () => {
    const withoutUpc = await postProduct({
      categoryCode: 'BEB',
      subCategoryCode: 'BEB-JUG',
    } as ProductWriteBody).expect(400);
    expectValidationMessage(withoutUpc, 'El código UPC debe tener 12 dígitos');

    const elevenDigits = await postProduct(
      productWriteBody({ upcCode: '99000000001' }),
    ).expect(400);
    expectValidationMessage(elevenDigits, 'El código UPC debe tener 12 dígitos');

    const withLetters = await postProduct(
      productWriteBody({ upcCode: '32871O122691' }),
    ).expect(400);
    expectValidationMessage(withLetters, 'El código UPC debe tener 12 dígitos');

    const withSpaces = await postProduct(
      productWriteBody({ upcCode: ' 990000000123 ' }),
    ).expect(400);
    expectValidationMessage(withSpaces, 'El código UPC debe tener 12 dígitos');
  });

  it('responde 400 nombrando categoryCode y subCategoryCode cuando faltan', async () => {
    const withoutCategory = await postProduct({
      upcCode: testUpc(23),
      subCategoryCode: 'BEB-JUG',
    } as ProductWriteBody).expect(400);
    expectValidationMessage(withoutCategory, 'La categoría es requerida');

    const withoutSubcategory = await postProduct({
      upcCode: testUpc(24),
      categoryCode: 'BEB',
      subCategoryCode: '',
    } as ProductWriteBody).expect(400);
    expectValidationMessage(withoutSubcategory, 'La subcategoría es requerida');
  });

  it('no guarda nada cuando la validación de forma falla', async () => {
    const before = await context.prisma.product.count();

    await postProduct({ categoryCode: 'BEB', subCategoryCode: 'BEB-JUG' } as ProductWriteBody)
      .expect(400);

    expect(await context.prisma.product.count()).toBe(before);
  });

  it('responde 409 UPC_ALREADY_EXISTS ante un código repetido', async () => {
    const body = productWriteBody({ upcCode: testUpc(25) });
    await postProduct(body).expect(201);
    const before = await context.prisma.product.count();

    const response = await postProduct({
      ...body,
      upcDescription: 'Otro producto',
    }).expect(409);

    expect(response.body).toEqual(UPC_ALREADY_EXISTS);
    expect(await context.prisma.product.count()).toBe(before);
  });

  it('responde 400 INVALID_CATEGORY_COMBINATION cuando la subcategoría no corresponde', async () => {
    const response = await postProduct(
      productWriteBody({
        upcCode: testUpc(26),
        categoryCode: 'LIM',
        subCategoryCode: 'BEB-JUG',
      }),
    ).expect(400);

    expect(response.body).toEqual(INVALID_CATEGORY_COMBINATION);
    expect(
      await context.prisma.product.findUnique({ where: { upcCode: testUpc(26) } }),
    ).toBeNull();
  });

  it('responde 400 INVALID_CATEGORY_COMBINATION cuando la subcategoría no existe', async () => {
    const response = await postProduct(
      productWriteBody({ upcCode: testUpc(27), subCategoryCode: 'NO-EXISTE' }),
    ).expect(400);

    expect(response.body).toEqual(INVALID_CATEGORY_COMBINATION);
  });

  it('responde 403 a un manager sin cambiar el catálogo', async () => {
    const before = await context.prisma.product.count();

    const response = await postProduct(
      productWriteBody({ upcCode: testUpc(28) }),
      managerToken,
    ).expect(403);

    expect(response.body).toEqual(FORBIDDEN);
    expect(await context.prisma.product.count()).toBe(before);
  });

  it('responde 401 sin credencial sin cambiar el catálogo', async () => {
    const before = await context.prisma.product.count();

    const response = await request(context.app.getHttpServer())
      .post('/products')
      .send(productWriteBody({ upcCode: testUpc(29) }))
      .expect(401);

    expect(response.body).toEqual(INVALID_CREDENTIALS);
    expect(await context.prisma.product.count()).toBe(before);
  });
});

describe('PUT /products/:id y PATCH /products/:id', () => {
  async function createForUpdate(sequence: number): Promise<Response> {
    return postProduct(
      productWriteBody({ upcCode: testUpc(sequence), upcDescription: 'Original' }),
    ).expect(201);
  }

  it('actualiza con PUT y refresca updatedDate conservando la auditoría de alta', async () => {
    const created = await createForUpdate(31);
    await new Promise((resolve) => setTimeout(resolve, 1100));

    const response = await request(context.app.getHttpServer())
      .put(`/products/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(
        productWriteBody({
          upcCode: testUpc(31),
          upcDescription: 'Actualizado por PUT',
        }),
      )
      .expect(200);

    expect(response.body.id).toBe(created.body.id);
    expect(response.body.upcDescription).toBe('Actualizado por PUT');
    expect(response.body.dateAdded).toBe(created.body.dateAdded);
    expect(response.body.addedBy).toBe(created.body.addedBy);
    expect(response.body.modifiedBy).toBe(ADMIN.username);
    expect(Date.parse(response.body.updatedDate)).toBeGreaterThan(
      Date.parse(created.body.updatedDate),
    );

    const detail = await request(context.app.getHttpServer())
      .get(`/products/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(detail.body.upcDescription).toBe('Actualizado por PUT');
  });

  it('actualiza con PATCH igual que con PUT', async () => {
    const created = await createForUpdate(32);

    const response = await request(context.app.getHttpServer())
      .patch(`/products/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(
        productWriteBody({
          upcCode: testUpc(32),
          upcDescription: 'Actualizado por PATCH',
          categoryCode: 'BEB',
          subCategoryCode: 'BEB-AGU',
        }),
      )
      .expect(200);

    expect(response.body.upcDescription).toBe('Actualizado por PATCH');
    expect(response.body.subcategoryCode).toBe('BEB-AGU');
    expect(response.body.modifiedBy).toBe(ADMIN.username);
  });

  it('responde 409 cuando el UPC pertenece a otro producto', async () => {
    await postProduct(productWriteBody({ upcCode: testUpc(33) })).expect(201);
    const created = await createForUpdate(34);

    const response = await request(context.app.getHttpServer())
      .put(`/products/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(productWriteBody({ upcCode: testUpc(33) }))
      .expect(409);

    expect(response.body).toEqual(UPC_ALREADY_EXISTS);
  });

  it('responde 400 de validación sin escribir', async () => {
    const created = await createForUpdate(35);

    const response = await request(context.app.getHttpServer())
      .put(`/products/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ upcCode: '123', categoryCode: 'BEB', subCategoryCode: 'BEB-JUG' })
      .expect(400);

    expectValidationMessage(response, 'El código UPC debe tener 12 dígitos');
  });

  it.each(['999999', 'abc', '1.5', '-1'])(
    'responde 404 PRODUCT_NOT_FOUND para el identificador %j',
    async (id) => {
      const response = await request(context.app.getHttpServer())
        .put(`/products/${id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(productWriteBody({ upcCode: testUpc(36) }))
        .expect(404);

      expect(response.body).toEqual({
        statusCode: 404,
        message: 'Producto no encontrado',
        errorCode: 'PRODUCT_NOT_FOUND',
      });
      expect(Object.keys(response.body).sort()).toEqual([
        'errorCode',
        'message',
        'statusCode',
      ]);
    },
  );

  it('responde 403 a un manager sin cambiar el catálogo', async () => {
    const created = await createForUpdate(37);
    const before = await context.prisma.product.findUnique({
      where: { id: created.body.id },
      select: { upcDescription: true },
    });

    const response = await request(context.app.getHttpServer())
      .patch(`/products/${created.body.id}`)
      .set('Authorization', `Bearer ${managerToken}`)
      .send(productWriteBody({ upcCode: testUpc(37), upcDescription: 'Intruso' }))
      .expect(403);

    expect(response.body).toEqual(FORBIDDEN);
    expect(
      await context.prisma.product.findUnique({
        where: { id: created.body.id },
        select: { upcDescription: true },
      }),
    ).toEqual(before);
  });
});

describe('DELETE /products/:id', () => {
  it('elimina el producto y responde 204 sin cuerpo', async () => {
    const created = await postProduct(
      productWriteBody({ upcCode: testUpc(41) }),
    ).expect(201);

    const response = await request(context.app.getHttpServer())
      .delete(`/products/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    expect(response.text).toBe('');
    expect(response.body).toEqual({});
    await request(context.app.getHttpServer())
      .get(`/products/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);

    const list = await request(context.app.getHttpServer())
      .get('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(
      list.body.filter(
        (product: { upcCode: string }) => product.upcCode === testUpc(41),
      ),
    ).toHaveLength(0);
  });

  it('responde 404 al repetir el borrado', async () => {
    const created = await postProduct(
      productWriteBody({ upcCode: testUpc(42) }),
    ).expect(201);
    await request(context.app.getHttpServer())
      .delete(`/products/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(204);

    const response = await request(context.app.getHttpServer())
      .delete(`/products/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);

    expect(response.body).toEqual({
      statusCode: 404,
      message: 'Producto no encontrado',
      errorCode: 'PRODUCT_NOT_FOUND',
    });
  });

  it.each(['999999', 'abc', '1.5', '-1'])(
    'responde 404 PRODUCT_NOT_FOUND para el identificador %j',
    async (id) => {
      const response = await request(context.app.getHttpServer())
        .delete(`/products/${id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(response.body).toEqual({
        statusCode: 404,
        message: 'Producto no encontrado',
        errorCode: 'PRODUCT_NOT_FOUND',
      });
    },
  );

  it('responde 403 a un manager sin borrar el producto', async () => {
    const created = await postProduct(
      productWriteBody({ upcCode: testUpc(43) }),
    ).expect(201);

    const response = await request(context.app.getHttpServer())
      .delete(`/products/${created.body.id}`)
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(403);

    expect(response.body).toEqual(FORBIDDEN);
    expect(
      await context.prisma.product.findUnique({
        where: { id: created.body.id },
        select: { id: true },
      }),
    ).not.toBeNull();
  });

  it('no implementa GET /products/:id/delete', async () => {
    const created = await postProduct(
      productWriteBody({ upcCode: testUpc(44) }),
    ).expect(201);

    await request(context.app.getHttpServer())
      .get(`/products/${created.body.id}/delete`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(404);

    expect(
      await context.prisma.product.findUnique({
        where: { id: created.body.id },
        select: { id: true },
      }),
    ).not.toBeNull();
  });
});

describe('Matriz de autorización de las escrituras', () => {
  it('rechaza al manager en POST, PUT, PATCH y DELETE sin cambiar el catálogo', async () => {
    const created = await postProduct(
      productWriteBody({ upcCode: testUpc(45) }),
    ).expect(201);
    const before = await context.prisma.product.count();
    const body = productWriteBody({ upcCode: testUpc(45) });

    const responses = await Promise.all([
      request(context.app.getHttpServer())
        .post('/products')
        .set('Authorization', `Bearer ${managerToken}`)
        .send(body),
      request(context.app.getHttpServer())
        .put(`/products/${created.body.id}`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send(body),
      request(context.app.getHttpServer())
        .patch(`/products/${created.body.id}`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send(body),
      request(context.app.getHttpServer())
        .delete(`/products/${created.body.id}`)
        .set('Authorization', `Bearer ${managerToken}`),
    ]);

    for (const response of responses) {
      expect(response.status).toBe(403);
      expect(response.body).toEqual(FORBIDDEN);
    }
    expect(await context.prisma.product.count()).toBe(before);
  });

  it('rechaza sin credencial en POST, PUT, PATCH y DELETE sin cambiar el catálogo', async () => {
    const created = await postProduct(
      productWriteBody({ upcCode: testUpc(46) }),
    ).expect(201);
    const before = await context.prisma.product.count();
    const body = productWriteBody({ upcCode: testUpc(46) });

    const responses = await Promise.all([
      request(context.app.getHttpServer()).post('/products').send(body),
      request(context.app.getHttpServer())
        .put(`/products/${created.body.id}`)
        .send(body),
      request(context.app.getHttpServer())
        .patch(`/products/${created.body.id}`)
        .send(body),
      request(context.app.getHttpServer()).delete(`/products/${created.body.id}`),
    ]);

    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual(INVALID_CREDENTIALS);
    }
    expect(await context.prisma.product.count()).toBe(before);
  });
});
