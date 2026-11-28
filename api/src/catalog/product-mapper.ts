import type { Prisma } from '../generated/prisma/client';
import { toIsoUtc } from '../common/iso-date';
import type {
  ProductDetail,
  ProductListItem,
  ProductSummary,
} from './catalog-contract';

export const PRODUCT_ITEM_SELECTION = {
  id: true,
  upcCode: true,
  upcDescription: true,
  subcategoryCode: true,
  dateAdded: true,
  updatedDate: true,
  subcategory: {
    select: {
      name: true,
      categoryCode: true,
      category: { select: { name: true } },
    },
  },
} as const;

export type ProductItemRow = Prisma.ProductGetPayload<{
  select: typeof PRODUCT_ITEM_SELECTION;
}>;

export function toProductListItem(row: ProductItemRow): ProductListItem {
  return {
    id: row.id,
    upcCode: row.upcCode,
    upcDescription: row.upcDescription,
    categoryCode: row.subcategory.categoryCode,
    categoryName: row.subcategory.category.name,
    subcategoryCode: row.subcategoryCode,
    subcategoryName: row.subcategory.name,
    dateAdded: toIsoUtc(row.dateAdded),
    updatedDate: toIsoUtc(row.updatedDate),
  };
}

export const PRODUCT_DETAIL_SELECTION = {
  ...PRODUCT_ITEM_SELECTION,
  addedBy: true,
  modifiedBy: true,
} as const;

export type ProductDetailRow = Prisma.ProductGetPayload<{
  select: typeof PRODUCT_DETAIL_SELECTION;
}>;

export function toProductDetail(row: ProductDetailRow): ProductDetail {
  return {
    ...toProductListItem(row),
    addedBy: row.addedBy,
    modifiedBy: row.modifiedBy,
  };
}

export const PRODUCT_SUMMARY_SELECTION = {
  upcCode: true,
  upcDescription: true,
  subcategoryCode: true,
  dateAdded: true,
  updatedDate: true,
  addedBy: true,
  modifiedBy: true,
  subcategory: { select: { categoryCode: true } },
} as const;

export type ProductSummaryRow = Prisma.ProductGetPayload<{
  select: typeof PRODUCT_SUMMARY_SELECTION;
}>;

export function toProductSummary(row: ProductSummaryRow): ProductSummary {
  return {
    upcCode: row.upcCode,
    upcDescription: row.upcDescription,
    subcategoryCode: row.subcategoryCode,
    addedBy: row.addedBy,
    modifiedBy: row.modifiedBy,
    categoryCode: row.subcategory.categoryCode,
    dateAdded: toIsoUtc(row.dateAdded),
    updatedDate: toIsoUtc(row.updatedDate),
  };
}
