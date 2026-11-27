import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module';
import { setupApp } from '../../src/bootstrap';
import { PrismaService } from '../../src/prisma/prisma.service';

export type TestApp = {
  app: INestApplication;
  prisma: PrismaService;
};

export async function createTestApp(): Promise<TestApp> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  setupApp(app);
  await app.init();

  return { app, prisma: app.get(PrismaService) };
}
