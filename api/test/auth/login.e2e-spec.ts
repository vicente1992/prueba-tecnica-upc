import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from '../fixtures/test-app';

const ADMIN = { username: 'admin@prueba.local', password: 'Admin123!' };
const MANAGER = { username: 'manager@prueba.local', password: 'Manager123!' };

describe('POST /auth/login', () => {
  let app: INestApplication;

  beforeAll(async () => {
    ({ app } = await createTestApp());
  });

  afterAll(async () => {
    await app.close();
  });

  it('devuelve una credencial para el administrador', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send(ADMIN)
      .expect(200);

    expect(typeof response.body.accessToken).toBe('string');
    expect(response.body.accessToken.split('.')).toHaveLength(3);
  });

  it('devuelve una credencial para el rol de consulta', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send(MANAGER)
      .expect(200);

    const claims = JSON.parse(
      Buffer.from(response.body.accessToken.split('.')[1], 'base64url').toString('utf8'),
    ) as { username: string; role: string };

    expect(claims.username).toBe(MANAGER.username);
    expect(claims.role).toBe('manager');
  });

  it('firma la credencial con el secreto de la API y vence en 8 horas', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send(ADMIN)
      .expect(200);

    const jwt = app.get(JwtService);
    const claims = await jwt.verifyAsync<{ sub: number; role: string; iat: number; exp: number }>(
      response.body.accessToken,
    );

    expect(claims.role).toBe('admin');
    expect(claims.exp - claims.iat).toBe(8 * 60 * 60);
  });

  it('responde el mismo rechazo genérico cuando el usuario no existe', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'nadie@prueba.local', password: 'Admin123!' })
      .expect(401);

    expect(response.body).toEqual({
      statusCode: 401,
      message: 'Credenciales inválidas',
      errorCode: 'INVALID_CREDENTIALS',
    });
  });

  it('responde el mismo rechazo genérico cuando la contraseña es incorrecta', async () => {
    const missingUser = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: 'nadie@prueba.local', password: 'Admin123!' })
      .expect(401);

    const wrongPassword = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: ADMIN.username, password: 'otra' })
      .expect(401);

    expect(wrongPassword.body).toEqual(missingUser.body);
  });

  it('rechaza un cuerpo malformado con el detalle del DTO', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: '', password: '' })
      .expect(400);

    expect(response.body.accessToken).toBeUndefined();
    expect(response.body.message).toEqual(
      expect.arrayContaining(['El usuario es requerido', 'La contraseña es requerida']),
    );
  });

  it('rechaza una contraseña compuesta solo por espacios', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ username: ADMIN.username, password: '   ' })
      .expect(400);

    expect(response.body.message).toEqual(['La contraseña no puede ser solo espacios']);
  });

  it('ignora la cabecera X-Jwt-Secret', async () => {
    const withoutHeader = await request(app.getHttpServer())
      .post('/auth/login')
      .send(ADMIN)
      .expect(200);

    const withHeader = await request(app.getHttpServer())
      .post('/auth/login')
      .set('X-Jwt-Secret', 'cualquier-valor')
      .send(ADMIN)
      .expect(200);

    expect(typeof withHeader.body.accessToken).toBe('string');
    expect(typeof withoutHeader.body.accessToken).toBe('string');
  });

  it('responde 404 al método GET del contrato anterior', async () => {
    await request(app.getHttpServer())
      .get('/auth/login?username=admin%40prueba.local&password=Admin123%21')
      .expect(404);
  });
});
