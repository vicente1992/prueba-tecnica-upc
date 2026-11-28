import { Injectable, NotFoundException } from '@nestjs/common';
import {
  findProductById,
  listProducts as listProductRows,
} from '../catalog/queries/catalog-queries';
import type {
  ProductDetail,
  ProductListItem,
} from '../catalog/queries/catalog-queries';
import { PRODUCT_NOT_FOUND_BODY } from '../common/error-bodies';
import { PrismaService } from '../prisma/prisma.service';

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
}
