import { normalizeCode } from '../csv/normalize-row';
import type {
  CatalogClient,
  CategorySummary,
  ProductSummary,
  SubcategorySummary,
} from './catalog-query-types';

export type {
  CatalogClient,
  CategorySummary,
  ProductSummary,
  SubcategorySummary,
} from './catalog-query-types';

function toIsoUtc(value: Date): string {
  return value.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export async function listCategories(
  prisma: CatalogClient,
): Promise<CategorySummary[]> {
  const categories = await prisma.category.findMany({
    orderBy: { code: 'asc' },
    select: {
      code: true,
      name: true,
      _count: { select: { subcategories: true } },
    },
  });

  return categories.map(({ code, name, _count }) => ({
    code,
    name,
    subcategoryCount: _count.subcategories,
  }));
}

export async function listSubcategories(
  prisma: CatalogClient,
  categoryCode: string,
): Promise<SubcategorySummary[]> {
  const subcategories = await prisma.subcategory.findMany({
    where: { categoryCode: normalizeCode(categoryCode) },
    orderBy: { code: 'asc' },
    select: { code: true, name: true, categoryCode: true },
  });

  return subcategories.map(({ code, name, categoryCode }) => ({
    code,
    name,
    categoryCode,
  }));
}

export async function listProductsBySubcategory(
  prisma: CatalogClient,
  subcategoryCode: string,
): Promise<ProductSummary[]> {
  const products = await prisma.product.findMany({
    where: { subcategoryCode: normalizeCode(subcategoryCode) },
    orderBy: { upcCode: 'asc' },
    select: {
      upcCode: true,
      upcDescription: true,
      subcategoryCode: true,
      dateAdded: true,
      updatedDate: true,
      addedBy: true,
      modifiedBy: true,
      subcategory: { select: { categoryCode: true } },
    },
  });

  return products.map(({ upcCode, upcDescription, subcategoryCode, addedBy, modifiedBy, subcategory, ...rest }) => ({
    upcCode,
    upcDescription,
    subcategoryCode,
    addedBy,  
    modifiedBy,
    categoryCode: subcategory.categoryCode,
    dateAdded: toIsoUtc(rest.dateAdded),
    updatedDate: toIsoUtc(rest.updatedDate),
  
  }));
}
