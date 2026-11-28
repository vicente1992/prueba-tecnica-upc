import { authorizedFetch } from './api-client';
import { apiError } from './api-errors';
import {
  parseProduct,
  parseProducts,
  type DeleteProductResult,
  type ProductResult,
  type ProductsResult,
  type ProductWritePayload,
} from './products-contract';

async function sendProductWrite(
  path: string,
  method: 'POST' | 'PUT',
  payload: ProductWritePayload,
): Promise<ProductResult> {
  const result = await authorizedFetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!result.ok) {
    return result;
  }

  const body: unknown = await result.response.json().catch(() => null);
  const product = parseProduct(body);

  return product === null
    ? { ok: false, error: apiError('server-error') }
    : { ok: true, product };
}

export async function fetchProducts(): Promise<ProductsResult> {
  const result = await authorizedFetch('/products');
  if (!result.ok) {
    return result;
  }

  const payload: unknown = await result.response.json().catch(() => null);
  const products = parseProducts(payload);

  return products === null
    ? { ok: false, error: apiError('server-error') }
    : { ok: true, products };
}

export async function fetchProduct(id: string): Promise<ProductResult> {
  const result = await authorizedFetch(`/products/${encodeURIComponent(id)}`);
  if (!result.ok) {
    return result;
  }

  const payload: unknown = await result.response.json().catch(() => null);
  const product = parseProduct(payload);

  return product === null
    ? { ok: false, error: apiError('server-error') }
    : { ok: true, product };
}

export async function createProduct(payload: ProductWritePayload): Promise<ProductResult> {
  return sendProductWrite('/products', 'POST', payload);
}

export async function updateProduct(
  id: number,
  payload: ProductWritePayload,
): Promise<ProductResult> {
  return sendProductWrite(`/products/${id}`, 'PUT', payload);
}

export async function deleteProduct(id: number): Promise<DeleteProductResult> {
  const result = await authorizedFetch(`/products/${id}`, { method: 'DELETE' });
  if (!result.ok) {
    return result;
  }
  return { ok: true };
}
