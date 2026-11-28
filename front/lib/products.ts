import { authorizedFetch } from './api-client';
import { apiError } from './api-errors';
import {
  parseProduct,
  parseProducts,
  type ProductResult,
  type ProductsResult,
} from './products-contract';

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
