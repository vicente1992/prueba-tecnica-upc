import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  FORBIDDEN_BODY,
  INTERNAL_ERROR_BODY,
  INVALID_CREDENTIALS_BODY,
} from './error-bodies';

@Catch()
export class ContractExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ContractExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const status = exception instanceof HttpException ? exception.getStatus() : 500;

    if (status === HttpStatus.UNAUTHORIZED) {
      response.status(status).json(INVALID_CREDENTIALS_BODY);
      return;
    }

    if (status === HttpStatus.FORBIDDEN) {
      response.status(status).json(FORBIDDEN_BODY);
      return;
    }

    if (exception instanceof HttpException) {
      response.status(status).json(exception.getResponse());
      return;
    }

    this.logger.error(
      'Error no controlado',
      exception instanceof Error ? exception.stack : String(exception),
    );
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(INTERNAL_ERROR_BODY);
  }
}
