import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { WriteAccessGuard } from './write-access.guard';

@Module({
  providers: [{ provide: APP_GUARD, useClass: WriteAccessGuard }],
})
export class AuthorizationModule {}
