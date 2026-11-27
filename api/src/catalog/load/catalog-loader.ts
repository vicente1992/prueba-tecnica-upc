import { readFileSync } from 'node:fs';
import { CatalogCsvError, parseCatalogCsv, toRawObject } from '../csv/catalog-csv';
import {
  analyzeRow,
  buildMemberships,
  type NormalizedRow,
} from '../csv/normalize-row';
import { seedUsers } from '../../users/seed-users';
import type { PrismaClient } from '../../generated/prisma/client';
import {
  emptyCatalogCounts,
  type ImportRowStatus,
  type LoadSummary,
  type RowRejection,
  type RowWarning,
} from './load-summary';

import {
  CatalogLoadError,
  LOAD_LOCK_KEY,
  TRANSACTION_TIMEOUT_MS,
  type DuplicateRow,
  type RowErrors,
} from './catalog-load-contract';

export {
  CatalogLoadError,
  LOAD_LOCK_KEY,
  TRANSACTION_TIMEOUT_MS,
} from './catalog-load-contract';

export async function loadCatalog(
  prisma: PrismaClient,
  filePath: string,
): Promise<LoadSummary> {
  const content = readFile(filePath);
  const { rows } = parse(filePath, content);
  const memberships = buildMemberships(rows);

  const winners: NormalizedRow[] = [];
  const rejections: RowRejection[] = [];
  const warnings: RowWarning[] = [];
  const analyzed: Array<{
    line: number;
    status: ImportRowStatus;
    raw: Record<string, string> | { fields: string[] };
    errors: RowErrors | null;
    row?: NormalizedRow;
  }> = [];

  const candidates: NormalizedRow[] = [];

  for (const source of rows) {
    const result = analyzeRow(source, memberships);

    if (result.kind === 'rejected') {
      rejections.push({
        line: result.line,
        upc: result.upc,
        codes: result.codes,
        detail: result.detail,
      });
      analyzed.push({
        line: source.line,
        status: 'rejected',
        raw:
          source.fields.length === 9
            ? toRawObject(source.fields)
            : { fields: source.fields },
        errors: { codes: result.codes, detail: result.detail },
      });
      continue;
    }

    for (const code of result.warnings) {
      warnings.push({ line: result.row.line, code });
    }
    candidates.push(result.row);
    analyzed.push({
      line: source.line,
      status: 'loaded',
      raw: result.row.raw,
      errors: null,
      row: result.row,
    });
  }

  const duplicates = resolveDuplicates(candidates, winners);
  const duplicateByLine = new Map<number, DuplicateRow>();

  for (const duplicate of duplicates) {
    duplicateByLine.set(duplicate.line, duplicate);
    const entry = analyzed.find((item) => item.line === duplicate.line);
    if (entry) {
      entry.status = 'duplicate';
      entry.errors = {
        upcCode: duplicate.upcCode,
        duplicateOfLine: duplicate.winnerLine,
      };
      entry.row = undefined;
    }
  }

  const loadResult = await prisma.$transaction(
    async (tx) => {
      // `pg_advisory_xact_lock` returns void, which Prisma cannot deserialize;
      // casting it keeps the query readable and the lock still held until commit.
      await tx.$queryRawUnsafe(
        `SELECT pg_advisory_xact_lock(hashtext('${LOAD_LOCK_KEY}'))::text AS lock`,
      );

      for (const entry of analyzed) {
        await tx.importRow.upsert({
          where: { lineNumber: entry.line },
          update: {
            raw: entry.raw,
            status: entry.status,
            errors: entry.errors ?? undefined,
          },
          create: {
            lineNumber: entry.line,
            raw: entry.raw,
            status: entry.status,
            errors: entry.errors ?? undefined,
          },
        });
      }

      const categoryData = uniqueBy(
        winners.map((row) => ({ code: row.categoryCode, name: row.categoryCode })),
        (category) => category.code,
      );
      const subcategoryData = uniqueBy(
        winners.map((row) => ({
          code: row.subcategoryCode,
          name: row.subcategoryCode,
          categoryCode: row.categoryCode,
        })),
        (subcategory) => subcategory.code,
      );

      const createdCategories = await tx.category.createMany({
        data: categoryData,
        skipDuplicates: true,
      });
      const createdSubcategories = await tx.subcategory.createMany({
        data: subcategoryData,
        skipDuplicates: true,
      });
      const createdProducts = await tx.product.createMany({
        data: winners.map((row) => ({
          upcCode: row.upcCode,
          upcDescription: row.upcDescription,
          subcategoryCode: row.subcategoryCode,
          addedBy: row.addedBy,
          modifiedBy: row.modifiedBy,
        })),
        skipDuplicates: true,
      });

      const users = await seedUsers(tx as unknown as PrismaClient);

      const [categories, subcategories, products] = await Promise.all([
        tx.category.count(),
        tx.subcategory.count(),
        tx.product.count(),
      ]);

      return {
        catalog: { categories, subcategories, products },
        created: {
          categories: createdCategories.count,
          subcategories: createdSubcategories.count,
          products: createdProducts.count,
        },
        users: { created: users.created.length, kept: users.kept.length },
      };
    },
    { maxWait: 10_000, timeout: TRANSACTION_TIMEOUT_MS },
  );

  return {
    file: filePath,
    rows: {
      total: rows.length,
      loaded: winners.length,
      rejected: rejections.length,
      duplicate: duplicates.length,
    },
    catalog: loadResult.catalog,
    created: loadResult.created,
    users: loadResult.users,
    rejections,
    warnings,
  };
}

function resolveDuplicates(
  candidates: NormalizedRow[],
  winners: NormalizedRow[],
): DuplicateRow[] {
  const groups = new Map<string, NormalizedRow[]>();

  for (const row of candidates) {
    const group = groups.get(row.upcCode) ?? [];
    group.push(row);
    groups.set(row.upcCode, group);
  }

  const duplicates: DuplicateRow[] = [];

  for (const group of groups.values()) {
    const winner = group.reduce((best, row) => {
      if (row.updatedDate.getTime() > best.updatedDate.getTime()) {
        return row;
      }
      if (
        row.updatedDate.getTime() === best.updatedDate.getTime() &&
        row.line > best.line
      ) {
        return row;
      }
      return best;
    });

    winners.push(winner);
    for (const row of group) {
      if (row.line !== winner.line) {
        duplicates.push({
          line: row.line,
          winnerLine: winner.line,
          upcCode: row.upcCode,
        });
      }
    }
  }

  return duplicates;
}

function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    const value = key(item);
    if (!seen.has(value)) {
      seen.add(value);
      result.push(item);
    }
  }
  return result;
}

function readFile(filePath: string): string {
  try {
    return readFileSync(filePath, 'utf8');
  } catch {
    throw new CatalogLoadError(`No se encontró el archivo: ${filePath}`);
  }
}

function parse(filePath: string, content: string) {
  try {
    return parseCatalogCsv(content);
  } catch (error) {
    if (error instanceof CatalogCsvError) {
      throw new CatalogLoadError(`${error.message} (${filePath})`);
    }
    throw error;
  }
}

export { emptyCatalogCounts };
