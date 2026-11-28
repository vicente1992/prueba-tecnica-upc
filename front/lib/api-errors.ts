import { MESSAGES, type ApiError, type ApiErrorCode } from './api-error-contract';

export type { ApiError, ApiErrorCode } from './api-error-contract';

export function apiError(code: ApiErrorCode, details?: string[]): ApiError {
  const error: ApiError = { code, message: MESSAGES[code] };
  if (code === 'validation' && details && details.length > 0) {
    error.details = details;
    error.message = details.join(' ');
  }
  return error;
}

export function offlineError(): ApiError {
  return apiError('offline');
}

function validationDetails(payload: unknown): string[] {
  if (typeof payload !== 'object' || payload === null) {
    return [];
  }
  const message = (payload as { message?: unknown }).message;
  if (Array.isArray(message)) {
    return message.filter((item): item is string => typeof item === 'string');
  }
  return typeof message === 'string' ? [message] : [];
}

export function classifyResponse(
  status: number,
  payload: unknown,
  authenticated: boolean,
): ApiError | null {
  const handlers: Record<number, () => ApiError> = {
    400: () => apiError('validation', validationDetails(payload)),
    401: () => apiError(authenticated ? 'session-expired' : 'invalid-credentials'),
    403: () => apiError('forbidden'),
    404: () => apiError('not-found'),
    409: () => apiError('conflict'),
  };

  return handlers[status]?.() ?? (status >= 500 ? apiError('server-error') : null);
}
