import type { PrismaClient } from '../../generated/prisma/client';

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

export type ProductSummary = {
  upcCode: string;
  upcDescription: string | null;
  subcategoryCode: string;
  categoryCode: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
};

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

export type CatalogClient = Pick<
  PrismaClient,
  'category' | 'subcategory' | 'product'
>;
