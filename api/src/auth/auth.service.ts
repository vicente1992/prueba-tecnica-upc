import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { UsersRepository } from '../users/users.repository';
import type { AccessTokenClaims } from './auth.types';
import { DECOY_HASH, invalidCredentials } from './auth-utils';
import type { LoginDto } from './login.dto';


@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly jwt: JwtService,
  ) {}

  async login({ username, password }: LoginDto): Promise<{ accessToken: string }> {
    const user = await this.users.findByUsername(username);
    const matches = await bcrypt.compare(password, user?.passwordHash ?? DECOY_HASH);

    if (!user || !matches) {
      throw invalidCredentials();
    }

    const claims: AccessTokenClaims = {
      sub: user.id,
      username: user.username,
      role: user.role,
    };

    return { accessToken: await this.jwt.signAsync(claims) };
  }
}
