import type { ApiError } from './api-errors';

export type ProductListItem = {
  id: number;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  categoryName: string;
  subcategoryCode: string;
  subcategoryName: string;
  dateAdded: string;
  updatedDate: string;
};

export type ProductDetail = ProductListItem & {
  addedBy: string;
  modifiedBy: string;
};

export type ProductsResult =
  | { ok: true; products: ProductListItem[] }
  | { ok: false; error: ApiError };

export type ProductResult =
  | { ok: true; product: ProductDetail }
  | { ok: false; error: ApiError };

export type DeleteProductResult =
  | { ok: true }
  | { ok: false; error: ApiError };

export type ProductWritePayload = {
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
};

function isProductListItem(value: unknown): value is ProductListItem {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'number' &&
    typeof item.upcCode === 'string' &&
    (item.upcDescription === null || typeof item.upcDescription === 'string') &&
    typeof item.categoryCode === 'string' &&
    typeof item.categoryName === 'string' &&
    typeof item.subcategoryCode === 'string' &&
    typeof item.subcategoryName === 'string' &&
    typeof item.dateAdded === 'string' &&
    typeof item.updatedDate === 'string'
  );
}

export function isProductDetail(value: unknown): value is ProductDetail {
  if (!isProductListItem(value)) {
    return false;
  }
  const detail = value as Record<string, unknown>;
  return (
    typeof detail.addedBy === 'string' && typeof detail.modifiedBy === 'string'
  );
}

export function parseProducts(value: unknown): ProductListItem[] | null {
  if (!Array.isArray(value) || !value.every(isProductListItem)) {
    return null;
  }
  return value;
}

export function parseProduct(value: unknown): ProductDetail | null {
  return isProductDetail(value) ? value : null;
}
