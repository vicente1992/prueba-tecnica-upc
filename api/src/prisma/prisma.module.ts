import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * Exported globally so feature modules inject `PrismaService` without importing
 * this module one by one. There must be exactly one client per application:
 * every instance owns its own connection pool.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
