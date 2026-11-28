export type ApiErrorCode =
  | 'invalid-credentials'
  | 'validation'
  | 'conflict'
  | 'session-expired'
  | 'forbidden'
  | 'not-found'
  | 'server-error'
  | 'offline';

export type ApiError = {
  code: ApiErrorCode;
  message: string;
  details?: string[];
};

export const MESSAGES: Record<ApiErrorCode, string> = {
  'invalid-credentials': 'Credenciales inválidas.',
  validation: 'Revisá los datos del formulario.',
  conflict: 'Ese código UPC ya existe.',
  'session-expired': 'Tu sesión terminó. Volvé a ingresar.',
  forbidden: 'No tenés permiso para esta operación.',
  'not-found': 'No encontramos ese producto.',
  'server-error': 'El servidor no pudo completar la operación.',
  offline: 'No se pudo conectar con el servidor.',
};
