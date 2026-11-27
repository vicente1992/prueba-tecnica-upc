import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PrismaService } from '../../src/prisma/prisma.service';
import { createProbeApp } from '../fixtures/with-probe';
import { ADMIN, MANAGER, loginToken } from '../fixtures/tokens';

describe('Permisos por método HTTP', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createProbeApp());
  });

  afterAll(async () => {
    await app.close();
  });

  it('permite leer a los dos roles', async () => {
    const adminToken = await loginToken(app, ADMIN.username, ADMIN.password);
    const managerToken = await loginToken(app, MANAGER.username, MANAGER.password);

    await request(app.getHttpServer())
      .get('/probe')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get('/probe')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);
  });

  it('permite escribir al administrador', async () => {
    const token = await loginToken(app, ADMIN.username, ADMIN.password);

    await request(app.getHttpServer())
      .post('/probe')
      .set('Authorization', `Bearer ${token}`)
      .send({ upcCode: '012345678905' })
      .expect(200);
  });

  it('rechaza la escritura del rol de consulta con 403', async () => {
    const token = await loginToken(app, MANAGER.username, MANAGER.password);
    const before = await prisma.product.count();

    const response = await request(app.getHttpServer())
      .post('/probe')
      .set('Authorization', `Bearer ${token}`)
      .send({ upcCode: '012345678905' })
      .expect(403);

    expect(response.body).toEqual({
      statusCode: 403,
      message: 'No autorizado para esta operación',
      errorCode: 'FORBIDDEN',
    });
    expect(await prisma.product.count()).toBe(before);
  });

  it('exige credencial antes de evaluar el permiso de escritura', async () => {
    await request(app.getHttpServer()).post('/probe').send({}).expect(401);
  });
});
