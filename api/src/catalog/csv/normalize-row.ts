import type { RejectionCode, WarningCode } from '../load/load-summary';
import { EXPECTED_HEADER } from './csv-columns';
import { toRawObject } from './catalog-csv';
import type { RawCsvRow } from './csv-types';
import type {
  RowAnalysis,
  SubcategoryMemberships,
} from './normalized-row-types';

export type {
  NormalizedRow,
  RowAnalysis,
  SubcategoryMemberships,
} from './normalized-row-types';

const UPC_PATTERN = /^[0-9]{12}$/;
const ISO_UTC_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/;
const FALLBACK_AUDIT_USER = 'import';



export function normalizeCode(value: string): string {
  return value.trim().toUpperCase();
}

export function buildMemberships(rows: RawCsvRow[]): Map<string, string> {
  const memberships = new Map<string, string>();

  for (const { fields } of rows) {
    if (fields.length !== EXPECTED_HEADER.length) {
      continue;
    }
    const categoryCode = normalizeCode(fields[3] ?? '');
    const subcategoryCode = normalizeCode(fields[4] ?? '');
    const upcCode = (fields[2] ?? '').trim();

    if (!categoryCode || !subcategoryCode || !UPC_PATTERN.test(upcCode)) {
      continue;
    }
    if (!memberships.has(subcategoryCode)) {
      memberships.set(subcategoryCode, categoryCode);
    }
  }

  return memberships;
}

export function parseIsoUtc(value: string): Date | null {
  const match = ISO_UTC_PATTERN.exec(value.trim());
  if (!match) {
    return null;
  }

  const [year, month, day, hour, minute, second] = match
    .slice(1)
    .map((part) => Number(part));
  const date = new Date(
    Date.UTC(year, month - 1, day, hour, minute, second),
  );

  const roundTrips =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute &&
    date.getUTCSeconds() === second;

  return roundTrips ? date : null;
}

export function analyzeRow(
  source: RawCsvRow,
  memberships: SubcategoryMemberships,
): RowAnalysis {
  const { line, fields } = source;

  if (fields.length !== EXPECTED_HEADER.length) {
    return {
      kind: 'rejected',
      line,
      upc: null,
      codes: ['estructura_invalida'],
      detail: `La línea tiene ${fields.length} campos y se esperaban ${EXPECTED_HEADER.length}.`,
    };
  }

  const [id, description, upc, category, subcategory, dateAdded, updatedDate, addedBy, modifiedBy] =
    fields;

  const upcCode = upc.trim();
  const categoryCode = normalizeCode(category);
  const subcategoryCode = normalizeCode(subcategory);

  const codes: RejectionCode[] = [];
  const details: string[] = [];

  if (!UPC_PATTERN.test(upcCode)) {
    codes.push('upc_invalido');
    details.push(`upcCode "${upc}" no son 12 dígitos numéricos.`);
  }
  if (!categoryCode) {
    codes.push('categoria_requerida');
    details.push('categoryCode está vacío.');
  }
  if (!subcategoryCode) {
    codes.push('subcategoria_requerida');
    details.push('subCategoryCode está vacío.');
  }

  const dateAddedValue = parseIsoUtc(dateAdded);
  const updatedDateValue = parseIsoUtc(updatedDate);
  if (!dateAddedValue) {
    codes.push('fecha_invalida');
    details.push(`dateAdded "${dateAdded}" no es ISO 8601 UTC válida.`);
  }
  if (!updatedDateValue) {
    codes.push('fecha_invalida');
    details.push(`updatedDate "${updatedDate}" no es ISO 8601 UTC válida.`);
  }

  if (categoryCode && subcategoryCode) {
    const owner = memberships.get(subcategoryCode);
    if (owner && owner !== categoryCode) {
      codes.push('subcategoria_no_pertenece');
      details.push(
        `La subcategoría ${subcategoryCode} pertenece a ${owner}, no a ${categoryCode}.`,
      );
    }
  }

  if (
    codes.length > 0 ||
    !dateAddedValue ||
    !updatedDateValue
  ) {
    return {
      kind: 'rejected',
      line,
      upc: upcCode || null,
      codes: [...new Set(codes)],
      detail: details.join(' '),
    };
  }

  const warnings: WarningCode[] = [];
  if (updatedDateValue.getTime() < dateAddedValue.getTime()) {
    warnings.push('updated_antes_de_added');
  }

  return {
    kind: 'valid',
    warnings,
    row: {
      line,
      sourceId: id.trim() || null,
      upcCode,
      upcDescription: description.trim() || null,
      categoryCode,
      subcategoryCode,
      dateAdded: dateAddedValue,
      updatedDate: updatedDateValue,
      addedBy: addedBy.trim() || FALLBACK_AUDIT_USER,
      modifiedBy: modifiedBy.trim() || FALLBACK_AUDIT_USER,
      raw: toRawObject(fields),
    },
  };
}
