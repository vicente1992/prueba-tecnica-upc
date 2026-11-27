import type { INestApplication } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, it } from 'vitest';
import type { PrismaService } from '../../src/prisma/prisma.service';
import { createProbeApp } from '../fixtures/with-probe';
import { ADMIN, loginToken } from '../fixtures/tokens';

const TEMP_USER = 'temporal@prueba.local';

describe('Sesión: el rol se relee de la base', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createProbeApp());
  });

  afterAll(async () => {
    await prisma.user.update({
      where: { username: ADMIN.username },
      data: { role: 'admin' },
    });
    await prisma.user.deleteMany({ where: { username: TEMP_USER } });
    await app.close();
  });

  it('un token de administrador pierde escritura si el rol cambia en la base', async () => {
    const token = await loginToken(app, ADMIN.username, ADMIN.password);

    await request(app.getHttpServer())
      .post('/probe')
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(200);

    await prisma.user.update({
      where: { username: ADMIN.username },
      data: { role: 'manager' },
    });

    await request(app.getHttpServer())
      .post('/probe')
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .expect(403);
  });

  it('un token de un usuario eliminado deja de servir', async () => {
    await prisma.user.create({
      data: {
        username: TEMP_USER,
        passwordHash: bcrypt.hashSync('Temporal123!', 10),
        role: 'admin',
      },
    });

    const token = await loginToken(app, TEMP_USER, 'Temporal123!');

    await prisma.user.delete({ where: { username: TEMP_USER } });

    await request(app.getHttpServer())
      .get('/')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });
});
