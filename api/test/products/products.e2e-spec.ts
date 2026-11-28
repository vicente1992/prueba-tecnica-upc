import 'dotenv/config';
import path from 'node:path';
import request from 'supertest';
import { loadCatalog } from '../../src/catalog/load/catalog-loader';
import { createTestApp, type TestApp } from '../fixtures/test-app';
import { ADMIN, MANAGER, loginToken } from '../fixtures/tokens';

const CSV_PATH = path.resolve(process.cwd(), '../data/productos.csv');
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

let context: TestApp;
let adminToken: string;
let managerToken: string;

beforeAll(async () => {
  context = await createTestApp();
  await loadCatalog(context.prisma, CSV_PATH);
  adminToken = await loginToken(context.app, ADMIN.username, ADMIN.password);
  managerToken = await loginToken(context.app, MANAGER.username, MANAGER.password);
});

afterAll(async () => {
  await context.app.close();
});

describe('GET /products', () => {
  it('lista los 109 productos para un administrador', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body).toHaveLength(109);
  });

  it('lista los mismos productos para un manager', async () => {
    const asManager = await request(context.app.getHttpServer())
      .get('/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    const asAdmin = await request(context.app.getHttpServer())
      .get('/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(asManager.body).toEqual(asAdmin.body);
  });

  it('ordena por identificador ascendente', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    const ids = response.body.map((product: { id: number }) => product.id);
    expect(ids).toEqual(ids.slice().sort((left: number, right: number) => left - right));
  });

  it('incluye los nueve campos de la lista', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    const [product] = response.body;
    expect(Object.keys(product).sort()).toEqual(
      [
        'categoryCode',
        'categoryName',
        'dateAdded',
        'id',
        'subcategoryCode',
        'subcategoryName',
        'upcCode',
        'upcDescription',
        'updatedDate',
      ].sort(),
    );
    expect(typeof product.id).toBe('number');
    expect(product.categoryName.length).toBeGreaterThan(0);
    expect(product.subcategoryName.length).toBeGreaterThan(0);
  });

  it('entrega el UPC como texto de doce dígitos y conserva el cero inicial', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    for (const product of response.body) {
      expect(typeof product.upcCode).toBe('string');
      expect(product.upcCode).toHaveLength(12);
    }
    const leadingZero = response.body.find(
      (product: { upcCode: string }) => product.upcCode === '010433218194',
    );
    expect(leadingZero).toBeDefined();
  });

  it('conserva una descripción vacía como null y no la omite', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    const withoutDescription = response.body.filter(
      (product: { upcDescription: string | null }) => product.upcDescription === null,
    );
    expect(withoutDescription).toHaveLength(1);
    expect(withoutDescription[0]).toHaveProperty('upcDescription');
  });

  it('entrega las fechas en ISO 8601 UTC sin milisegundos', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/products')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    for (const product of response.body) {
      expect(product.dateAdded).toMatch(ISO_UTC);
      expect(product.updatedDate).toMatch(ISO_UTC);
    }
  });

  it('responde 401 sin token', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/products')
      .expect(401);

    expect(response.body).toEqual({
      statusCode: 401,
      message: 'Credenciales inválidas',
      errorCode: 'INVALID_CREDENTIALS',
    });
    expect(response.body).not.toHaveProperty('products');
  });

  it('responde 401 con un token inválido', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/products')
      .set('Authorization', 'Bearer no-es-un-token')
      .expect(401);

    expect(response.body.errorCode).toBe('INVALID_CREDENTIALS');
  });
});

describe('GET /products/:id', () => {
  async function firstProductId(): Promise<number> {
    const [product] = await context.prisma.product.findMany({
      orderBy: { id: 'asc' },
      select: { id: true },
      take: 1,
    });
    return product.id;
  }

  it('devuelve el detalle con todos los campos para un manager', async () => {
    const id = await firstProductId();

    const response = await request(context.app.getHttpServer())
      .get(`/products/${id}`)
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    expect(response.body.id).toBe(id);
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
    expect(typeof response.body.upcCode).toBe('string');
    expect(response.body.upcCode).toHaveLength(12);
    expect(response.body.dateAdded).toMatch(ISO_UTC);
    expect(response.body.updatedDate).toMatch(ISO_UTC);
    expect(response.body.addedBy.length).toBeGreaterThan(0);
    expect(response.body.modifiedBy.length).toBeGreaterThan(0);
  });

  it('devuelve la misma información a un administrador', async () => {
    const id = await firstProductId();

    const asManager = await request(context.app.getHttpServer())
      .get(`/products/${id}`)
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);
    const asAdmin = await request(context.app.getHttpServer())
      .get(`/products/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(asAdmin.body).toEqual(asManager.body);
  });

  it.each(['999999', 'abc', '1.5', '-1'])(
    'responde 404 PRODUCT_NOT_FOUND para el identificador %j',
    async (id) => {
      const response = await request(context.app.getHttpServer())
        .get(`/products/${id}`)
        .set('Authorization', `Bearer ${managerToken}`)
        .expect(404);

      expect(response.body).toEqual({
        statusCode: 404,
        message: 'Producto no encontrado',
        errorCode: 'PRODUCT_NOT_FOUND',
      });
    },
  );

  it('no filtra detalle interno en el 404', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/products/999999')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(404);

    const serialized = JSON.stringify(response.body);
    expect(serialized).not.toContain('prisma');
    expect(serialized).not.toContain('SELECT');
    expect(Object.keys(response.body).sort()).toEqual([
      'errorCode',
      'message',
      'statusCode',
    ]);
  });

  it('responde 401 sin token', async () => {
    const id = await firstProductId();

    const response = await request(context.app.getHttpServer())
      .get(`/products/${id}`)
      .expect(401);

    expect(response.body.errorCode).toBe('INVALID_CREDENTIALS');
  });
});
