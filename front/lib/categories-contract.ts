import type { ApiError } from './api-errors';

export type CategorySummary = {
  code: string;
  name: string;
  subcategoryCount: number;
};

export type SubcategorySummary = {
  code: string;
  name: string;
  categoryCode: string;
};

export type CategoriesResult =
  | { ok: true; categories: CategorySummary[] }
  | { ok: false; error: ApiError };

export type SubcategoriesResult =
  | { ok: true; subcategories: SubcategorySummary[] }
  | { ok: false; error: ApiError };

function isCategorySummary(value: unknown): value is CategorySummary {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item.code === 'string' &&
    typeof item.name === 'string' &&
    typeof item.subcategoryCount === 'number'
  );
}

function isSubcategorySummary(value: unknown): value is SubcategorySummary {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item.code === 'string' &&
    typeof item.name === 'string' &&
    typeof item.categoryCode === 'string'
  );
}

export function parseCategories(value: unknown): CategorySummary[] | null {
  if (!Array.isArray(value) || !value.every(isCategorySummary)) {
    return null;
  }
  return value;
}

export function parseSubcategories(value: unknown): SubcategorySummary[] | null {
  if (!Array.isArray(value) || !value.every(isSubcategorySummary)) {
    return null;
  }
  return value;
}
