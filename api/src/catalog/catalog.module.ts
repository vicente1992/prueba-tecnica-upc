import { Module } from '@nestjs/common';
import { CategoriesRepository } from './categories.repository';
import { ProductsRepository } from './products.repository';

@Module({
  providers: [CategoriesRepository, ProductsRepository],
  exports: [CategoriesRepository, ProductsRepository],
})
export class CatalogModule {}
