import { Injectable } from '@nestjs/common';
import {
  listCategories as listCategoryRows,
  listSubcategories as listSubcategoryRows,
} from '../catalog/queries/catalog-queries';
import type {
  CategorySummary,
  SubcategorySummary,
} from '../catalog/queries/catalog-queries';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  listCategories(): Promise<CategorySummary[]> {
    return listCategoryRows(this.prisma);
  }

  listSubcategories(categoryCode: string): Promise<SubcategorySummary[]> {
    return listSubcategoryRows(this.prisma, categoryCode);
  }
}
