import { Body, Controller, Get, HttpCode, Module, Post } from '@nestjs/common';

@Controller('probe')
export class ProbeController {
  @Get()
  read(): { ok: true } {
    return { ok: true };
  }

  @Post()
  @HttpCode(200)
  write(@Body() body: unknown): { ok: true; body: unknown } {
    return { ok: true, body };
  }
}

@Module({ controllers: [ProbeController] })
export class ProbeModule {}
