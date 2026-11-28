import { Injectable } from '@nestjs/common';
import type { SessionUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import type { UserCredentials } from './users-contract';

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByUsername(username: string): Promise<UserCredentials | null> {
    return this.prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        role: true,
        passwordHash: true,
      },
    });
  }

  findById(id: number): Promise<SessionUser | null> {
    return this.prisma.user.findUnique({
      where: { id },
      select: { id: true, username: true, role: true },
    });
  }
}
