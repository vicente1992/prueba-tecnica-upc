import { HttpStatus } from '@nestjs/common';

export const INVALID_CREDENTIALS_BODY = {
  statusCode: HttpStatus.UNAUTHORIZED,
  message: 'Credenciales inválidas',
  errorCode: 'INVALID_CREDENTIALS',
};

export const FORBIDDEN_BODY = {
  statusCode: HttpStatus.FORBIDDEN,
  message: 'No autorizado para esta operación',
  errorCode: 'FORBIDDEN',
};

export const INTERNAL_ERROR_BODY = {
  statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
  message: 'Error interno',
  errorCode: 'INTERNAL_ERROR',
};

export const PRODUCT_NOT_FOUND_BODY = {
  statusCode: HttpStatus.NOT_FOUND,
  message: 'Producto no encontrado',
  errorCode: 'PRODUCT_NOT_FOUND',
};

export const UPC_ALREADY_EXISTS_BODY = {
  statusCode: HttpStatus.CONFLICT,
  message: 'El código UPC ya existe',
  errorCode: 'UPC_ALREADY_EXISTS',
};

export const INVALID_CATEGORY_COMBINATION_BODY = {
  statusCode: HttpStatus.BAD_REQUEST,
  message: 'La subcategoría no pertenece a la categoría indicada',
  errorCode: 'INVALID_CATEGORY_COMBINATION',
};
