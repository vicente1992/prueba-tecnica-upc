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
} from '../catalog/catalog-contract';
import { Roles } from '../authorization/roles.decorator';
import { Role } from '../generated/prisma/client';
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
  @Roles(Role.admin)
  createProduct(
    @Body() body: ProductWriteDto,
    @CurrentUser() user: SessionUser,
  ): Promise<ProductDetail> {
    return this.productsService.createProduct(body, { username: user.username });
  }

  @Put(':id')
  @Roles(Role.admin)
  putProduct(
    @Param('id', ProductIdPipe) id: number,
    @Body() body: ProductWriteDto,
    @CurrentUser() user: SessionUser,
  ): Promise<ProductDetail> {
    return this.updateProduct(id, body, user);
  }

  @Patch(':id')
  @Roles(Role.admin)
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
  @Roles(Role.admin)
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteProduct(@Param('id', ProductIdPipe) id: number): Promise<void> {
    return this.productsService.deleteProduct(id);
  }
}
