import { UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { INVALID_CREDENTIALS_BODY } from '../common/error-bodies';

export const DECOY_HASH = bcrypt.hashSync('credencial-invalida', 10);

export function invalidCredentials(): UnauthorizedException {
  return new UnauthorizedException(INVALID_CREDENTIALS_BODY);
}
