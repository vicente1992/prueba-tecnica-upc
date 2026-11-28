import { Injectable } from '@nestjs/common';
import type {
  CategorySummary,
  SubcategorySummary,
} from '../catalog/catalog-contract';
import { CategoriesRepository } from '../catalog/categories.repository';

@Injectable()
export class CategoriesService {
  constructor(private readonly categories: CategoriesRepository) {}

  listCategories(): Promise<CategorySummary[]> {
    return this.categories.listCategories();
  }

  listSubcategories(categoryCode: string): Promise<SubcategorySummary[]> {
    return this.categories.listSubcategories(categoryCode);
  }
}
