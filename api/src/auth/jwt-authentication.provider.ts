import { ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  AuthenticationError,
  AuthenticationProvider,
  AuthenticationRegistry,
} from '@nestjs/authentication';
import { PrismaService } from '../prisma/prisma.service';
import type { AccessTokenClaims, SessionUser } from './auth.types';

@Injectable()
export class JwtAuthenticationProvider extends AuthenticationProvider<SessionUser> {
  constructor(
    registry: AuthenticationRegistry,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {
    super();
    registry.registerProvider(this);
  }

  async authenticate(context: ExecutionContext): Promise<{ user: SessionUser } | null> {
    const header = this.header(context, 'authorization');

    if (!header?.startsWith('Bearer ')) {
      return null;
    }

    const token = header.slice('Bearer '.length).trim();

    if (!token) {
      return null;
    }

    let claims: AccessTokenClaims;

    try {
      claims = await this.jwt.verifyAsync<AccessTokenClaims>(token);
    } catch {
      throw new AuthenticationError('Credenciales inválidas');
    }

    const user = await this.prisma.user.findUnique({ where: { id: claims.sub } });

    if (!user) {
      throw new AuthenticationError('Credenciales inválidas');
    }

    return { user: { id: user.id, username: user.username, role: user.role } };
  }

  challenge(): string {
    return 'Bearer';
  }
}
