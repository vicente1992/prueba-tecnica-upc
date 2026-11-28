import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import type { Response } from 'express';
import type { HealthReport } from './health-contract';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  @Public()
  async check(
    @Res({ passthrough: true }) response: Response,
  ): Promise<HealthReport> {
    const report = await this.health.check();

    if (report.status !== 'ok') {
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
    }

    return report;
  }
}
