import type { INestApplication } from '@nestjs/common';
import request from 'supertest';

export async function loginToken(
  app: INestApplication,
  username: string,
  password: string,
): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/auth/login')
    .send({ username, password })
    .expect(200);

  return response.body.accessToken as string;
}

export const ADMIN = { username: 'admin@prueba.local', password: 'Admin123!' };
export const MANAGER = { username: 'manager@prueba.local', password: 'Manager123!' };
