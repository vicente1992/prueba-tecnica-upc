import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { FORBIDDEN_BODY } from '../common/error-bodies';
import { Role } from '../generated/prisma/client';
import type { SessionUser } from '../auth/auth.types';
import { isWriteMethod } from './write-methods';

type RequestWithUser = { method: string; user?: SessionUser | null };

@Injectable()
export class WriteAccessGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithUser>();

    if (!isWriteMethod(request.method)) {
      return true;
    }

    if (!request.user) {
      return true;
    }

    if (request.user.role === Role.admin) {
      return true;
    }

    throw new ForbiddenException(FORBIDDEN_BODY);
  }
}
