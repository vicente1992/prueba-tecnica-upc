import type { ApiError } from './api-errors';
import type { Session } from './session';

export type LoginResult =
  | { ok: true; session: Session }
  | { ok: false; error: ApiError };

export type ApiResult =
  | { ok: true; response: Response }
  | { ok: false; error: ApiError };
