import type { PrismaClient } from '../../src/generated/prisma/client';

export const TEST_UPC_PREFIX = '9900000000';
export const LEADING_ZERO_UPC = '099000000017';

export type ProductWriteBody = {
  upcCode: string;
  upcDescription?: string | null;
  categoryCode: string;
  subCategoryCode: string;
};

export function testUpc(sequence: number): string {
  return `${TEST_UPC_PREFIX}${String(sequence).padStart(2, '0')}`;
}

export function productWriteBody(
  overrides: Partial<ProductWriteBody> = {},
): ProductWriteBody {
  return {
    upcCode: testUpc(1),
    upcDescription: 'Producto de prueba',
    categoryCode: 'BEB',
    subCategoryCode: 'BEB-JUG',
    ...overrides,
  };
}

export async function removeTestProducts(
  prisma: Pick<PrismaClient, 'product'>,
): Promise<void> {
  await prisma.product.deleteMany({
    where: {
      OR: [
        { upcCode: { startsWith: TEST_UPC_PREFIX } },
        { upcCode: LEADING_ZERO_UPC },
      ],
    },
  });
}
