import { Module } from '@nestjs/common';
import { CatalogModule } from '../catalog/catalog.module';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';

@Module({
  imports: [CatalogModule],
  controllers: [ProductsController],
  providers: [ProductsService],
})
export class ProductsModule {}
