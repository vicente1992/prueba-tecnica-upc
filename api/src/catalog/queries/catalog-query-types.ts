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

export type CatalogClient = Pick<
  PrismaClient,
  'category' | 'subcategory' | 'product'
>;
