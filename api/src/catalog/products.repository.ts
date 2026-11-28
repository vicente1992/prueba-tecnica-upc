import { Injectable } from '@nestjs/common';
import { toIsoUtc } from '../common/iso-date';
import type { PrismaClient } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeCode } from './catalog-code';
import {
  ProductWriteError,
  type ProductDetail,
  type ProductListItem,
  type ProductSummary,
  type ProductWriteActor,
  type ProductWriteInput,
} from './catalog-contract';
import {
  PRODUCT_DETAIL_SELECTION,
  PRODUCT_ITEM_SELECTION,
  toProductListItem,
} from './product-mapper';

type ProductClient = Pick<PrismaClient, 'product' | 'subcategory'>;

type NormalizedWrite = {
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
};

@Injectable()
export class ProductsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listProducts(): Promise<ProductListItem[]> {
    const products = await this.prisma.product.findMany({
      orderBy: { id: 'asc' },
      select: PRODUCT_ITEM_SELECTION,
    });

    return products.map(toProductListItem);
  }

  findProductById(id: number): Promise<ProductDetail | null> {
    return this.readDetail(this.prisma, id);
  }

  async listProductsBySubcategory(
    subcategoryCode: string,
  ): Promise<ProductSummary[]> {
    const products = await this.prisma.product.findMany({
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

  async createProduct(
    input: ProductWriteInput,
    actor: ProductWriteActor,
  ): Promise<ProductDetail> {
    const write = this.normalizeWrite(input);
    await this.assertSubcategoryBelongsToCategory(this.prisma, write);
    await this.assertUpcAvailable(this.prisma, write.upcCode);

    const created = await this.prisma.product.create({
      data: {
        upcCode: write.upcCode,
        upcDescription: write.upcDescription,
        subcategoryCode: write.subCategoryCode,
        addedBy: actor.username,
        modifiedBy: actor.username,
      },
      select: { id: true },
    });

    return this.readWrittenProduct(this.prisma, created.id);
  }

  async updateProduct(
    id: number,
    input: ProductWriteInput,
    actor: ProductWriteActor,
  ): Promise<ProductDetail> {
    const write = this.normalizeWrite(input);

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.product.findUnique({
        where: { id },
        select: { id: true },
      });

      if (!current) {
        throw new ProductWriteError('PRODUCT_NOT_FOUND', 'Producto no encontrado');
      }

      await this.assertSubcategoryBelongsToCategory(tx, write);
      await this.assertUpcAvailable(tx, write.upcCode, id);

      await tx.product.update({
        where: { id },
        data: {
          upcCode: write.upcCode,
          upcDescription: write.upcDescription,
          subcategoryCode: write.subCategoryCode,
          updatedDate: new Date(),
          modifiedBy: actor.username,
        },
      });

      return this.readWrittenProduct(tx, id);
    });
  }

  async deleteProduct(id: number): Promise<void> {
    const deleted = await this.prisma.product.deleteMany({ where: { id } });

    if (deleted.count === 0) {
      throw new ProductWriteError('PRODUCT_NOT_FOUND', 'Producto no encontrado');
    }
  }

  private async readDetail(
    client: ProductClient,
    id: number,
  ): Promise<ProductDetail | null> {
    const product = await client.product.findUnique({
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

  private normalizeWrite(input: ProductWriteInput): NormalizedWrite {
    return {
      upcCode: input.upcCode,
      upcDescription: this.normalizeDescription(input.upcDescription),
      categoryCode: normalizeCode(input.categoryCode),
      subCategoryCode: normalizeCode(input.subCategoryCode),
    };
  }

  private normalizeDescription(value: string | null | undefined): string | null {
    const trimmed = value?.trim() ?? '';
    return trimmed === '' ? null : trimmed;
  }

  private async assertSubcategoryBelongsToCategory(
    client: ProductClient,
    write: NormalizedWrite,
  ): Promise<void> {
    const subcategory = await client.subcategory.findUnique({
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

  private async assertUpcAvailable(
    client: ProductClient,
    upcCode: string,
    excludeId?: number,
  ): Promise<void> {
    const existing = await client.product.findUnique({
      where: { upcCode },
      select: { id: true },
    });

    if (existing && existing.id !== excludeId) {
      throw new ProductWriteError('UPC_ALREADY_EXISTS', 'El código UPC ya existe');
    }
  }

  private async readWrittenProduct(
    client: ProductClient,
    id: number,
  ): Promise<ProductDetail> {
    const product = await this.readDetail(client, id);

    if (!product) {
      throw new ProductWriteError('PRODUCT_NOT_FOUND', 'Producto no encontrado');
    }

    return product;
  }
}
