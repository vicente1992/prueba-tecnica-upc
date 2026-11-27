import type { RejectionCode, WarningCode } from '../load/load-summary';

export type SubcategoryMemberships = ReadonlyMap<string, string>;

export type NormalizedRow = {
  line: number;
  sourceId: string | null;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subcategoryCode: string;
  dateAdded: Date;
  updatedDate: Date;
  addedBy: string;
  modifiedBy: string;
  raw: Record<string, string>;
};

export type RowAnalysis =
  | { kind: 'valid'; row: NormalizedRow; warnings: WarningCode[] }
  | {
      kind: 'rejected';
      line: number;
      upc: string | null;
      codes: RejectionCode[];
      detail: string;
    };
