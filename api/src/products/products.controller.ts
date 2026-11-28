import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import type { SessionUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import type {
  ProductDetail,
  ProductListItem,
} from '../catalog/queries/catalog-queries';
import { ProductIdPipe } from './product-id.pipe';
import { ProductWriteDto } from './product-write.dto';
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

  @Post()
  createProduct(
    @Body() body: ProductWriteDto,
    @CurrentUser() user: SessionUser,
  ): Promise<ProductDetail> {
    return this.productsService.createProduct(body, { username: user.username });
  }

  @Put(':id')
  putProduct(
    @Param('id', ProductIdPipe) id: number,
    @Body() body: ProductWriteDto,
    @CurrentUser() user: SessionUser,
  ): Promise<ProductDetail> {
    return this.updateProduct(id, body, user);
  }

  @Patch(':id')
  patchProduct(
    @Param('id', ProductIdPipe) id: number,
    @Body() body: ProductWriteDto,
    @CurrentUser() user: SessionUser,
  ): Promise<ProductDetail> {
    return this.updateProduct(id, body, user);
  }

  private updateProduct(
    id: number,
    body: ProductWriteDto,
    user: SessionUser,
  ): Promise<ProductDetail> {
    return this.productsService.updateProduct(id, body, {
      username: user.username,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteProduct(@Param('id', ProductIdPipe) id: number): Promise<void> {
    return this.productsService.deleteProduct(id);
  }
}
