import { Controller, Get, Param } from '@nestjs/common';
import type {
  ProductDetail,
  ProductListItem,
} from '../catalog/queries/catalog-queries';
import { ProductIdPipe } from './product-id.pipe';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  listProducts(): Promise<ProductListItem[]> {
    return this.productsService.listProducts();
  }

  @Get(':id')
  getProduct(@Param('id', ProductIdPipe) id: number): Promise<ProductDetail> {
    return this.productsService.getProduct(id);
  }
}
