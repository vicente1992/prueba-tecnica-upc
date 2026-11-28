import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import type {
  ProductDetail,
  ProductListItem,
} from '../../src/catalog/catalog-contract';
import type { ProductsRepository } from '../../src/catalog/products.repository';
import { PRODUCT_NOT_FOUND_BODY } from '../../src/common/error-bodies';
import { ProductsService } from '../../src/products/products.service';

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

type StubbedRepository = {
  listProducts: Mock<ProductsRepository['listProducts']>;
  findProductById: Mock<ProductsRepository['findProductById']>;
};

function createRepository(): StubbedRepository {
  return {
    listProducts: vi.fn<ProductsRepository['listProducts']>(),
    findProductById: vi.fn<ProductsRepository['findProductById']>(),
  };
}

describe('ProductsService', () => {
  let repository: StubbedRepository;

  beforeEach(() => {
    repository = createRepository();
  });

  function createService(): ProductsService {
    return new ProductsService(repository as ProductsRepository);
  }

  it('devuelve un arreglo vacío cuando el catálogo no tiene productos', async () => {
    repository.listProducts.mockResolvedValueOnce([]);

    await expect(createService().listProducts()).resolves.toEqual([]);
  });

  it('entrega la lista del repositorio sin transformarla', async () => {
    repository.listProducts.mockResolvedValueOnce([item]);

    await expect(createService().listProducts()).resolves.toEqual([item]);
  });

  it('responde producto no encontrado cuando el identificador no existe', async () => {
    repository.findProductById.mockResolvedValueOnce(null);

    const failure = await createService()
      .getProduct(999999)
      .catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(NotFoundException);
    expect((failure as NotFoundException).getResponse()).toEqual(
      PRODUCT_NOT_FOUND_BODY,
    );
    expect(repository.findProductById).toHaveBeenCalledWith(999999);
  });

  it('devuelve el producto cuando existe', async () => {
    repository.findProductById.mockResolvedValueOnce(detail);

    await expect(createService().getProduct(46)).resolves.toEqual(detail);
    expect(repository.findProductById).toHaveBeenCalledWith(46);
  });
});
