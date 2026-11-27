import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from '../fixtures/test-app';
import { ADMIN, loginToken } from '../fixtures/tokens';

const GENERIC_401 = {
  statusCode: 401,
  message: 'Credenciales inválidas',
  errorCode: 'INVALID_CREDENTIALS',
};

describe('Protección de los recursos', () => {
  let app: INestApplication;

  beforeAll(async () => {
    ({ app } = await createTestApp());
  });

  afterAll(async () => {
    await app.close();
  });

  it('responde 401 sin credencial', async () => {
    const response = await request(app.getHttpServer()).get('/').expect(401);

    expect(response.body).toEqual(GENERIC_401);
    expect(response.headers['www-authenticate']).toContain('Bearer');
  });

  it('responde 401 con una credencial manipulada', async () => {
    const response = await request(app.getHttpServer())
      .get('/')
      .set('Authorization', 'Bearer inventado')
      .expect(401);

    expect(response.body).toEqual(GENERIC_401);
  });

  it('responde 401 con una credencial firmada con otro secreto', async () => {
    const foreign = await new JwtService({ secret: 'otro-secreto-distinto' }).signAsync({
      sub: 1,
      username: ADMIN.username,
      role: 'admin',
    });

    const response = await request(app.getHttpServer())
      .get('/')
      .set('Authorization', `Bearer ${foreign}`)
      .expect(401);

    expect(response.body).toEqual(GENERIC_401);
  });

  it('responde 401 con una credencial vencida', async () => {
    const expired = await app.get(JwtService).signAsync(
      { sub: 1, username: ADMIN.username, role: 'admin' },
      { expiresIn: '-1s' },
    );

    const response = await request(app.getHttpServer())
      .get('/')
      .set('Authorization', `Bearer ${expired}`)
      .expect(401);

    expect(response.body).toEqual(GENERIC_401);
  });

  it('permite el acceso con una credencial válida', async () => {
    const token = await loginToken(app, ADMIN.username, ADMIN.password);

    await request(app.getHttpServer())
      .get('/')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
  });

  it('no devuelve datos del catálogo en el rechazo', async () => {
    const response = await request(app.getHttpServer()).get('/').expect(401);

    expect(Object.keys(response.body).sort()).toEqual(['errorCode', 'message', 'statusCode']);
  });
});
