import {
  BadRequestException,
  ConflictException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  findProductById,
  listProducts as listProductRows,
} from '../catalog/queries/catalog-queries';
import type {
  ProductDetail,
  ProductListItem,
} from '../catalog/queries/catalog-queries';
import {
  createProduct as createProductRow,
  deleteProduct as deleteProductRow,
  ProductWriteError,
  updateProduct as updateProductRow,
} from '../catalog/writes/product-writes';
import type {
  ProductWriteActor,
  ProductWriteErrorCode,
  ProductWriteInput,
} from '../catalog/writes/product-write-types';
import {
  INVALID_CATEGORY_COMBINATION_BODY,
  PRODUCT_NOT_FOUND_BODY,
  UPC_ALREADY_EXISTS_BODY,
} from '../common/error-bodies';
import { PrismaService } from '../prisma/prisma.service';

const WRITE_EXCEPTIONS: Record<ProductWriteErrorCode, () => HttpException> = {
  INVALID_CATEGORY_COMBINATION: () =>
    new BadRequestException(INVALID_CATEGORY_COMBINATION_BODY),
  UPC_ALREADY_EXISTS: () => new ConflictException(UPC_ALREADY_EXISTS_BODY),
  PRODUCT_NOT_FOUND: () => new NotFoundException(PRODUCT_NOT_FOUND_BODY),
};

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  listProducts(): Promise<ProductListItem[]> {
    return listProductRows(this.prisma);
  }

  async getProduct(id: number): Promise<ProductDetail> {
    const product = await findProductById(this.prisma, id);

    if (!product) {
      throw new NotFoundException(PRODUCT_NOT_FOUND_BODY);
    }

    return product;
  }

  async createProduct(
    input: ProductWriteInput,
    actor: ProductWriteActor,
  ): Promise<ProductDetail> {
    return this.write(() => createProductRow(this.prisma, input, actor));
  }

  async updateProduct(
    id: number,
    input: ProductWriteInput,
    actor: ProductWriteActor,
  ): Promise<ProductDetail> {
    return this.write(() => updateProductRow(this.prisma, id, input, actor));
  }

  async deleteProduct(id: number): Promise<void> {
    return this.write(() => deleteProductRow(this.prisma, id));
  }

  private async write<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      throw translateWriteError(error);
    }
  }
}

function translateWriteError(error: unknown): unknown {
  if (error instanceof ProductWriteError) {
    return WRITE_EXCEPTIONS[error.code]();
  }

  if (isUniqueViolation(error)) {
    return new ConflictException(UPC_ALREADY_EXISTS_BODY);
  }

  return error;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: unknown }).code === 'P2002'
  );
}
