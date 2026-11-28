import { normalizeCode } from '../csv/normalize-row';
import { findProductById } from '../queries/catalog-queries';
import type { ProductDetail } from '../queries/catalog-queries';
import {
  ProductWriteError,
  type ProductWriteActor,
  type ProductWriteClient,
  type ProductWriteInput,
} from './product-write-types';

export { ProductWriteError } from './product-write-types';
export type {
  ProductWriteActor,
  ProductWriteClient,
  ProductWriteErrorCode,
  ProductWriteInput,
} from './product-write-types';

type NormalizedWrite = {
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
};

export async function createProduct(
  prisma: ProductWriteClient,
  input: ProductWriteInput,
  actor: ProductWriteActor,
): Promise<ProductDetail> {
  const write = normalizeWrite(input);
  await assertSubcategoryBelongsToCategory(prisma, write);
  await assertUpcAvailable(prisma, write.upcCode);

  const created = await prisma.product.create({
    data: {
      upcCode: write.upcCode,
      upcDescription: write.upcDescription,
      subcategoryCode: write.subCategoryCode,
      addedBy: actor.username,
      modifiedBy: actor.username,
    },
    select: { id: true },
  });

  return findWrittenProduct(prisma, created.id);
}

export async function updateProduct(
  prisma: ProductWriteClient,
  id: number,
  input: ProductWriteInput,
  actor: ProductWriteActor,
): Promise<ProductDetail> {
  const write = normalizeWrite(input);
  const current = await prisma.product.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!current) {
    throw new ProductWriteError('PRODUCT_NOT_FOUND', 'Producto no encontrado');
  }

  await assertSubcategoryBelongsToCategory(prisma, write);
  await assertUpcAvailable(prisma, write.upcCode, id);

  await prisma.product.update({
    where: { id },
    data: {
      upcCode: write.upcCode,
      upcDescription: write.upcDescription,
      subcategoryCode: write.subCategoryCode,
      updatedDate: new Date(),
      modifiedBy: actor.username,
    },
  });

  return findWrittenProduct(prisma, id);
}

export async function deleteProduct(
  prisma: ProductWriteClient,
  id: number,
): Promise<void> {
  const deleted = await prisma.product.deleteMany({ where: { id } });

  if (deleted.count === 0) {
    throw new ProductWriteError('PRODUCT_NOT_FOUND', 'Producto no encontrado');
  }
}

function normalizeWrite(input: ProductWriteInput): NormalizedWrite {
  return {
    upcCode: input.upcCode,
    upcDescription: normalizeDescription(input.upcDescription),
    categoryCode: normalizeCode(input.categoryCode),
    subCategoryCode: normalizeCode(input.subCategoryCode),
  };
}

function normalizeDescription(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed === '' ? null : trimmed;
}

async function assertSubcategoryBelongsToCategory(
  prisma: ProductWriteClient,
  write: NormalizedWrite,
): Promise<void> {
  const subcategory = await prisma.subcategory.findUnique({
    where: { code: write.subCategoryCode },
    select: { categoryCode: true },
  });

  if (!subcategory || subcategory.categoryCode !== write.categoryCode) {
    throw new ProductWriteError(
      'INVALID_CATEGORY_COMBINATION',
      'La subcategoría no pertenece a la categoría indicada',
    );
  }
}

async function assertUpcAvailable(
  prisma: ProductWriteClient,
  upcCode: string,
  excludeId?: number,
): Promise<void> {
  const existing = await prisma.product.findUnique({
    where: { upcCode },
    select: { id: true },
  });

  if (existing && existing.id !== excludeId) {
    throw new ProductWriteError('UPC_ALREADY_EXISTS', 'El código UPC ya existe');
  }
}

async function findWrittenProduct(
  prisma: ProductWriteClient,
  id: number,
): Promise<ProductDetail> {
  const product = await findProductById(prisma, id);

  if (!product) {
    throw new ProductWriteError('PRODUCT_NOT_FOUND', 'Producto no encontrado');
  }

  return product;
}
