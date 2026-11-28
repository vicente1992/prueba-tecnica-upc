import { Controller, Get, Param } from '@nestjs/common';
import type {
  CategorySummary,
  SubcategorySummary,
} from '../catalog/queries/catalog-queries';
import { CategoriesService } from './categories.service';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  listCategories(): Promise<CategorySummary[]> {
    return this.categoriesService.listCategories();
  }

  @Get(':categoryCode/subcategories')
  listSubcategories(
    @Param('categoryCode') categoryCode: string,
  ): Promise<SubcategorySummary[]> {
    return this.categoriesService.listSubcategories(categoryCode);
  }
}
