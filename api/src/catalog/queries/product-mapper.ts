import type { Prisma } from '../../generated/prisma/client';
import { toIsoUtc } from '../../common/iso-date';
import type { ProductListItem } from './catalog-query-types';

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

export const PRODUCT_DETAIL_SELECTION = {
  ...PRODUCT_ITEM_SELECTION,
  addedBy: true,
  modifiedBy: true,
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
