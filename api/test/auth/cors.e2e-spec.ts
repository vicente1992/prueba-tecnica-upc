import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from '../fixtures/test-app';
import { ADMIN, loginToken } from '../fixtures/tokens';

const ALLOWED_ORIGIN = 'http://localhost:3000';
const FOREIGN_ORIGIN = 'http://origen-ajeno.example';

describe('CORS con lista blanca', () => {
  let app: INestApplication;

  beforeAll(async () => {
    ({ app } = await createTestApp());
  });

  afterAll(async () => {
    await app.close();
  });

  it('acepta el origen configurado', async () => {
    const token = await loginToken(app, ADMIN.username, ADMIN.password);

    const response = await request(app.getHttpServer())
      .get('/')
      .set('Origin', ALLOWED_ORIGIN)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.headers['access-control-allow-origin']).toBe(ALLOWED_ORIGIN);
  });

  it('no habilita un origen ajeno', async () => {
    const response = await request(app.getHttpServer())
      .get('/')
      .set('Origin', FOREIGN_ORIGIN);

    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('permite las cabeceras necesarias en el preflight', async () => {
    const response = await request(app.getHttpServer())
      .options('/auth/login')
      .set('Origin', ALLOWED_ORIGIN)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,authorization');

    expect(response.headers['access-control-allow-origin']).toBe(ALLOWED_ORIGIN);
    expect(String(response.headers['access-control-allow-headers'])).toContain('Authorization');
  });

  it('no habilita la cabecera X-Jwt-Secret: el Front no la envía', async () => {
    const response = await request(app.getHttpServer())
      .options('/auth/login')
      .set('Origin', ALLOWED_ORIGIN)
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'x-jwt-secret');

    expect(String(response.headers['access-control-allow-headers'] ?? '')).not.toContain('X-Jwt-Secret');
  });
});
