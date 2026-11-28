import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  findProductById,
  listProducts,
} from '../../src/catalog/queries/catalog-queries';
import type { ProductDetail, ProductListItem } from '../../src/catalog/queries/catalog-queries';
import { PRODUCT_NOT_FOUND_BODY } from '../../src/common/error-bodies';
import { ProductsService } from '../../src/products/products.service';
import type { PrismaService } from '../../src/prisma/prisma.service';

vi.mock('../../src/catalog/queries/catalog-queries', () => ({
  listProducts: vi.fn(),
  findProductById: vi.fn(),
}));

const prisma = {} as PrismaService;

const item: ProductListItem = {
  id: 46,
  upcCode: '795106933306',
  upcDescription: 'Producto de prueba',
  categoryCode: 'BEB',
  categoryName: 'Bebidas',
  subcategoryCode: 'BEB-JUG',
  subcategoryName: 'Jugos',
  dateAdded: '2026-11-27T18:53:00Z',
  updatedDate: '2026-11-27T18:53:00Z',
};

const detail: ProductDetail = {
  ...item,
  addedBy: 'carga-inicial',
  modifiedBy: 'carga-inicial',
};

describe('ProductsService', () => {
  beforeEach(() => {
    vi.mocked(listProducts).mockReset();
    vi.mocked(findProductById).mockReset();
  });

  it('devuelve un arreglo vacío cuando el catálogo no tiene productos', async () => {
    vi.mocked(listProducts).mockResolvedValueOnce([]);

    await expect(new ProductsService(prisma).listProducts()).resolves.toEqual([]);
  });

  it('entrega la lista de la consulta sin transformarla', async () => {
    vi.mocked(listProducts).mockResolvedValueOnce([item]);

    await expect(new ProductsService(prisma).listProducts()).resolves.toEqual([item]);
  });

  it('responde producto no encontrado cuando el identificador no existe', async () => {
    vi.mocked(findProductById).mockResolvedValueOnce(null);

    const failure = await new ProductsService(prisma)
      .getProduct(999999)
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(NotFoundException);
    expect((failure as NotFoundException).getResponse()).toEqual(
      PRODUCT_NOT_FOUND_BODY,
    );
    expect(findProductById).toHaveBeenCalledWith(prisma, 999999);
  });

  it('devuelve el producto cuando existe', async () => {
    vi.mocked(findProductById).mockResolvedValueOnce(detail);

    await expect(new ProductsService(prisma).getProduct(46)).resolves.toEqual(
      detail,
    );
    expect(findProductById).toHaveBeenCalledWith(prisma, 46);
  });
});
