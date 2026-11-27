import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ContractExceptionFilter } from './common/contract-exception.filter';
import { type Env, parseOrigins } from './config/env';

export function setupApp(app: INestApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);

  app.enableCors({
    origin: parseOrigins(config.get('CORS_ORIGINS', { infer: true })),
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Jwt-Secret'],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: false,
  });

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new ContractExceptionFilter());
  app.enableShutdownHooks();
}
