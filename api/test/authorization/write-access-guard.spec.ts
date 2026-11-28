import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { WriteAccessGuard } from '../../src/authorization/write-access.guard';
import type { SessionUser } from '../../src/auth/auth.types';
import { Role } from '../../src/generated/prisma/client';

const ADMIN: SessionUser = {
  id: 1,
  username: 'admin@prueba.local',
  role: Role.admin,
};
const MANAGER: SessionUser = {
  id: 2,
  username: 'manager@prueba.local',
  role: Role.manager,
};

function guardWith(roles: Role[] | undefined): WriteAccessGuard {
  const reflector = {
    getAllAndOverride: () => roles,
  } as unknown as Reflector;

  return new WriteAccessGuard(reflector);
}

function contextFor(
  method: string,
  user?: SessionUser | null,
): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ method, user }) }),
    getHandler: () => () => undefined,
    getClass: () => class {},
  } as unknown as ExecutionContext;
}

describe('WriteAccessGuard', () => {
  it('deja pasar una lectura sin roles declarados', () => {
    const guard = guardWith(undefined);

    expect(guard.canActivate(contextFor('GET', MANAGER))).toBe(true);
  });

  it('deja pasar una escritura del admin', () => {
    const guard = guardWith(undefined);

    expect(guard.canActivate(contextFor('POST', ADMIN))).toBe(true);
  });

  it('rechaza una escritura del manager', () => {
    const guard = guardWith(undefined);

    expect(() => guard.canActivate(contextFor('DELETE', MANAGER))).toThrow(
      ForbiddenException,
    );
  });

  it('aplica el rol declarado sobre una lectura', () => {
    const guard = guardWith([Role.admin]);

    expect(() => guard.canActivate(contextFor('GET', MANAGER))).toThrow(
      ForbiddenException,
    );
  });

  it('deja pasar el rol declarado', () => {
    const guard = guardWith([Role.admin]);

    expect(guard.canActivate(contextFor('GET', ADMIN))).toBe(true);
  });

  it('deja pasar al anónimo porque la autenticación rechaza antes', () => {
    const guard = guardWith([Role.admin]);

    expect(guard.canActivate(contextFor('POST', null))).toBe(true);
  });
});
