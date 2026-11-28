import { authorizedFetch } from './api-client';
import { apiError } from './api-errors';
import {
  parseCategories,
  parseSubcategories,
  type CategoriesResult,
  type SubcategoriesResult,
} from './categories-contract';

export async function fetchCategories(): Promise<CategoriesResult> {
  const result = await authorizedFetch('/categories');
  if (!result.ok) {
    return result;
  }

  const payload: unknown = await result.response.json().catch(() => null);
  const categories = parseCategories(payload);

  return categories === null
    ? { ok: false, error: apiError('server-error') }
    : { ok: true, categories };
}

export async function fetchSubcategories(categoryCode: string): Promise<SubcategoriesResult> {
  const result = await authorizedFetch(
    `/categories/${encodeURIComponent(categoryCode)}/subcategories`,
  );
  if (!result.ok) {
    return result;
  }

  const payload: unknown = await result.response.json().catch(() => null);
  const subcategories = parseSubcategories(payload);

  return subcategories === null
    ? { ok: false, error: apiError('server-error') }
    : { ok: true, subcategories };
}
