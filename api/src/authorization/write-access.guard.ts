import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { SessionUser } from '../auth/auth.types';
import { FORBIDDEN_BODY } from '../common/error-bodies';
import { Role } from '../generated/prisma/client';
import { ROLES_KEY } from './roles.decorator';
import { isWriteMethod } from './write-methods';

type RequestWithUser = { method: string; user?: SessionUser | null };

@Injectable()
export class WriteAccessGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const requiredRoles = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (requiredRoles?.length) {
      this.assertRole(request.user, requiredRoles);
      return true;
    }

    if (!isWriteMethod(request.method)) {
      return true;
    }

    this.assertRole(request.user, [Role.admin]);
    return true;
  }

  private assertRole(
    user: SessionUser | null | undefined,
    allowed: Role[],
  ): void {
    if (user && !allowed.includes(user.role)) {
      throw new ForbiddenException(FORBIDDEN_BODY);
    }
  }
}
