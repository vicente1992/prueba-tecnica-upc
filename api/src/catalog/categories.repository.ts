import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeCode } from './catalog-code';
import type { CategorySummary, SubcategorySummary } from './catalog-contract';

@Injectable()
export class CategoriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listCategories(): Promise<CategorySummary[]> {
    const categories = await this.prisma.category.findMany({
      orderBy: { code: 'asc' },
      select: {
        code: true,
        name: true,
        _count: { select: { subcategories: true } },
      },
    });

    return categories.map(({ code, name, _count }) => ({
      code,
      name,
      subcategoryCount: _count.subcategories,
    }));
  }

  async listSubcategories(categoryCode: string): Promise<SubcategorySummary[]> {
    const subcategories = await this.prisma.subcategory.findMany({
      where: { categoryCode: normalizeCode(categoryCode) },
      orderBy: { code: 'asc' },
      select: { code: true, name: true, categoryCode: true },
    });

    return subcategories.map(({ code, name, categoryCode }) => ({
      code,
      name,
      categoryCode,
    }));
  }
}
