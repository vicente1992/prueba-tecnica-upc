import { toIsoUtc } from '../../common/iso-date';
import { normalizeCode } from '../csv/normalize-row';
import type {
  CatalogClient,
  CategorySummary,
  ProductDetail,
  ProductListItem,
  ProductSummary,
  SubcategorySummary,
} from './catalog-query-types';
import {
  PRODUCT_DETAIL_SELECTION,
  PRODUCT_ITEM_SELECTION,
  toProductListItem,
} from './product-mapper';

export type {
  CatalogClient,
  CategorySummary,
  ProductDetail,
  ProductListItem,
  ProductSummary,
  SubcategorySummary,
} from './catalog-query-types';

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

  return products.map(
    ({
      upcCode,
      upcDescription,
      subcategoryCode,
      addedBy,
      modifiedBy,
      subcategory,
      dateAdded,
      updatedDate,
    }) => ({
      upcCode,
      upcDescription,
      subcategoryCode,
      addedBy,
      modifiedBy,
      categoryCode: subcategory.categoryCode,
      dateAdded: toIsoUtc(dateAdded),
      updatedDate: toIsoUtc(updatedDate),
    }),
  );
}

export async function listProducts(
  prisma: CatalogClient,
): Promise<ProductListItem[]> {
  const products = await prisma.product.findMany({
    orderBy: { id: 'asc' },
    select: PRODUCT_ITEM_SELECTION,
  });

  return products.map(toProductListItem);
}

export async function findProductById(
  prisma: CatalogClient,
  id: number,
): Promise<ProductDetail | null> {
  const product = await prisma.product.findUnique({
    where: { id },
    select: PRODUCT_DETAIL_SELECTION,
  });

  if (product === null) {
    return null;
  }

  return {
    ...toProductListItem(product),
    addedBy: product.addedBy,
    modifiedBy: product.modifiedBy,
  };
}
