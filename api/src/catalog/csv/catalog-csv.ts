import { parse } from 'csv-parse/sync';
import { EXPECTED_HEADER } from './csv-columns';
import type { ParsedCatalogCsv } from './csv-types';

export { EXPECTED_HEADER, type ExpectedColumn } from './csv-columns';
export type { ParsedCatalogCsv, RawCsvRow } from './csv-types';

export class CatalogCsvError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CatalogCsvError';
  }
}

export function parseCatalogCsv(content: string): ParsedCatalogCsv {
  let records: string[][];

  try {
    records = parse(content, {
      bom: true,
      columns: false,
      skip_empty_lines: false,
      relax_column_count: true,
      relax_quotes: false,
      trim: false,
    }) as string[][];
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new CatalogCsvError(`El archivo CSV no se pudo leer: ${reason}`);
  }

  if (records.length === 0) {
    throw new CatalogCsvError('El archivo CSV está vacío: falta la cabecera.');
  }

  const header = records[0].map((column) => column.trim());
  const expected = [...EXPECTED_HEADER];
  const sameLength = header.length === expected.length;

  if (!sameLength || header.some((column, index) => column !== expected[index])) {
    throw new CatalogCsvError(
      `Cabecera inesperada. Se esperaba: ${expected.join(', ')}. Se encontró: ${header.join(', ')}.`,
    );
  }

  return {
    rows: records.slice(1).map((fields, index) => ({
      line: index + 2,
      fields,
    })),
  };
}

export function toRawObject(fields: string[]): Record<string, string> {
  const raw: Record<string, string> = {};
  EXPECTED_HEADER.forEach((column, index) => {
    raw[column] = fields[index] ?? '';
  });
  return raw;
}
