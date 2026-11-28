import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseCatalogCsv } from '../../src/catalog/csv/catalog-csv';
import { normalizeCode } from '../../src/catalog/catalog-code';
import type { RawCsvRow } from '../../src/catalog/csv/csv-types';
import {
  analyzeRow,
  buildMemberships,
  parseIsoUtc,
} from '../../src/catalog/csv/normalize-row';

const CSV_PATH = path.resolve(process.cwd(), '../data/productos.csv');
const { rows } = parseCatalogCsv(readFileSync(CSV_PATH, 'utf8'));
const memberships = buildMemberships(rows);

function rowAt(line: number): RawCsvRow {
  const row = rows.find((candidate) => candidate.line === line);
  if (!row) {
    throw new Error(`La línea ${line} no existe en el archivo de prueba.`);
  }
  return row;
}

function syntheticRow(fields: string[], line = 999): RawCsvRow {
  return { line, fields };
}

const validFields = (
  overrides: Partial<Record<number, string>> = {},
): string[] => {
  const base = [
    '1',
    'Producto de prueba',
    '123456789012',
    'BEB',
    'BEB-AGU',
    '2026-01-15T14:30:00Z',
    '2026-01-16T14:30:00Z',
    'tester',
    'tester',
  ];
  for (const [index, value] of Object.entries(overrides)) {
    base[Number(index)] = value as string;
  }
  return base;
};

describe('buildMemberships', () => {
  it('deriva la categoría de cada subcategoría del primer par válido', () => {
    expect(memberships.get('LAC-LEC')).toBe('LAC');
    expect(memberships.get('BEB-JUG')).toBe('BEB');
    expect(memberships.get('SNK-GAL')).toBe('SNK');
  });
});

describe('normalizeCode', () => {
  it('recorta y pasa a mayúsculas los códigos', () => {
    expect(normalizeCode('  lac-yog ')).toBe('LAC-YOG');
  });
});

describe('parseIsoUtc', () => {
  it('acepta una fecha ISO 8601 UTC real', () => {
    expect(parseIsoUtc('2026-01-15T14:30:00Z')?.toISOString()).toBe(
      '2026-01-15T14:30:00.000Z',
    );
  });

  it('rechaza un día inexistente en lugar de desbordar al mes siguiente', () => {
    expect(parseIsoUtc('2026-02-30T10:00:00Z')).toBeNull();
  });

  it('rechaza un formato que no es ISO 8601 UTC', () => {
    expect(parseIsoUtc('15/03/2026 10:00')).toBeNull();
    expect(parseIsoUtc('2026-01-15T14:30:00-06:00')).toBeNull();
  });
});

describe('analyzeRow sobre el archivo oficial', () => {
  it('conserva el cero inicial del UPC (línea 24)', () => {
    const result = analyzeRow(rowAt(24), memberships);

    expect(result.kind).toBe('valid');
    if (result.kind !== 'valid') return;
    expect(result.row.upcCode).toBe('010433218194');
    expect(result.row.upcCode).toHaveLength(12);
  });

  it('rechaza un UPC de 11 dígitos (línea 32)', () => {
    const result = analyzeRow(rowAt(32), memberships);

    expect(result.kind).toBe('rejected');
    if (result.kind !== 'rejected') return;
    expect(result.codes).toEqual(['upc_invalido']);
  });

  it('rechaza la notación científica (línea 39)', () => {
    const result = analyzeRow(rowAt(39), memberships);

    expect(result.kind).toBe('rejected');
    if (result.kind !== 'rejected') return;
    expect(result.codes).toEqual(['upc_invalido']);
    expect(result.upc).toBe('4.24E+11');
  });

  it('rechaza la letra O en lugar del cero (línea 45)', () => {
    const result = analyzeRow(rowAt(45), memberships);

    expect(result.kind).toBe('rejected');
    if (result.kind !== 'rejected') return;
    expect(result.codes).toEqual(['upc_invalido']);
  });

  it('rechaza una subcategoría que pertenece a otra categoría (línea 81)', () => {
    const result = analyzeRow(rowAt(81), memberships);

    expect(result.kind).toBe('rejected');
    if (result.kind !== 'rejected') return;
    expect(result.codes).toEqual(['subcategoria_no_pertenece']);
  });

  it('rechaza una categoría vacía (línea 86)', () => {
    const result = analyzeRow(rowAt(86), memberships);

    expect(result.kind).toBe('rejected');
    if (result.kind !== 'rejected') return;
    expect(result.codes).toEqual(['categoria_requerida']);
  });

  it('rechaza una subcategoría vacía (línea 91)', () => {
    const result = analyzeRow(rowAt(91), memberships);

    expect(result.kind).toBe('rejected');
    if (result.kind !== 'rejected') return;
    expect(result.codes).toEqual(['subcategoria_requerida']);
  });

  it('rechaza el 30 de febrero (línea 101)', () => {
    const result = analyzeRow(rowAt(101), memberships);

    expect(result.kind).toBe('rejected');
    if (result.kind !== 'rejected') return;
    expect(result.codes).toEqual(['fecha_invalida']);
  });

  it('rechaza una fecha que no es ISO 8601 (línea 106)', () => {
    const result = analyzeRow(rowAt(106), memberships);

    expect(result.kind).toBe('rejected');
    if (result.kind !== 'rejected') return;
    expect(result.codes).toEqual(['fecha_invalida']);
  });

  it('rechaza una línea con columnas corridas (línea 116)', () => {
    const result = analyzeRow(rowAt(116), memberships);

    expect(result.kind).toBe('rejected');
    if (result.kind !== 'rejected') return;
    expect(result.codes).toEqual(['estructura_invalida']);
  });

  it('acepta con advertencia una fecha de modificación anterior al alta (línea 111)', () => {
    const result = analyzeRow(rowAt(111), memberships);

    expect(result.kind).toBe('valid');
    if (result.kind !== 'valid') return;
    expect(result.warnings).toEqual(['updated_antes_de_added']);
  });
});

describe('analyzeRow sobre casos sintéticos', () => {
  it('recorta los espacios alrededor del UPC', () => {
    const result = analyzeRow(
      syntheticRow(validFields({ 2: '  731135748917  ' })),
      memberships,
    );

    expect(result.kind).toBe('valid');
    if (result.kind !== 'valid') return;
    expect(result.row.upcCode).toBe('731135748917');
  });

  it('normaliza los códigos escritos en minúsculas', () => {
    const result = analyzeRow(
      syntheticRow(validFields({ 3: 'lac', 4: 'lac-yog' })),
      memberships,
    );

    expect(result.kind).toBe('valid');
    if (result.kind !== 'valid') return;
    expect(result.row.categoryCode).toBe('LAC');
    expect(result.row.subcategoryCode).toBe('LAC-YOG');
  });

  it('guarda una descripción vacía como null', () => {
    const result = analyzeRow(
      syntheticRow(validFields({ 1: '   ' })),
      memberships,
    );

    expect(result.kind).toBe('valid');
    if (result.kind !== 'valid') return;
    expect(result.row.upcDescription).toBeNull();
  });

  it('usa "import" cuando el archivo no trae usuario de auditoría', () => {
    const result = analyzeRow(
      syntheticRow(validFields({ 7: '', 8: '' })),
      memberships,
    );

    expect(result.kind).toBe('valid');
    if (result.kind !== 'valid') return;
    expect(result.row.addedBy).toBe('import');
    expect(result.row.modifiedBy).toBe('import');
  });
});
