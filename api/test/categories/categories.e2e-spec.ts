import 'dotenv/config';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadCatalog } from '../../src/catalog/load/catalog-loader';
import { createTestApp, type TestApp } from '../fixtures/test-app';
import { ADMIN, MANAGER, loginToken } from '../fixtures/tokens';

const CSV_PATH = path.resolve(process.cwd(), '../data/productos.csv');
const GENERIC_401 = {
  statusCode: 401,
  message: 'Credenciales inválidas',
  errorCode: 'INVALID_CREDENTIALS',
};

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

describe('GET /categories', () => {
  it('devuelve las categorías con su cantidad de subcategorías para un administrador', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThan(0);
    expect(response.body.map((category: { code: string }) => category.code)).toEqual(
      response.body
        .map((category: { code: string }) => category.code)
        .sort(),
    );
    for (const category of response.body) {
      expect(Object.keys(category).sort()).toEqual([
        'code',
        'name',
        'subcategoryCount',
      ]);
      expect(category.name.length).toBeGreaterThan(0);
      expect(category.subcategoryCount).toBeGreaterThan(0);
    }
  });

  it('devuelve la misma lista para un manager', async () => {
    const asAdmin = await request(context.app.getHttpServer())
      .get('/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    const asManager = await request(context.app.getHttpServer())
      .get('/categories')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    expect(asManager.body).toEqual(asAdmin.body);
  });

  it('responde 401 sin credencial', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/categories')
      .expect(401);

    expect(response.body).toEqual(GENERIC_401);
  });
});

describe('GET /categories/:categoryCode/subcategories', () => {
  it('devuelve solo las subcategorías de la categoría pedida', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/categories/BEB/subcategories')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    expect(response.body.length).toBeGreaterThan(0);
    for (const subcategory of response.body) {
      expect(Object.keys(subcategory).sort()).toEqual([
        'categoryCode',
        'code',
        'name',
      ]);
      expect(subcategory.categoryCode).toBe('BEB');
    }
    expect(response.body.map((subcategory: { code: string }) => subcategory.code)).toEqual(
      response.body
        .map((subcategory: { code: string }) => subcategory.code)
        .sort(),
    );
  });

  it('normaliza el código recibido antes de consultar', async () => {
    const upper = await request(context.app.getHttpServer())
      .get('/categories/BEB/subcategories')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);
    const lower = await request(context.app.getHttpServer())
      .get('/categories/%20beb%20/subcategories')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    expect(lower.body).toEqual(upper.body);
  });

  it('devuelve un arreglo vacío para un código desconocido', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/categories/NO-EXISTE/subcategories')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    expect(response.body).toEqual([]);
  });

  it('responde 401 sin credencial', async () => {
    const response = await request(context.app.getHttpServer())
      .get('/categories/BEB/subcategories')
      .expect(401);

    expect(response.body).toEqual(GENERIC_401);
  });
});
