export const LOAD_LOCK_KEY = 'catalog_initial_load';
export const TRANSACTION_TIMEOUT_MS = 60_000;

export class CatalogLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CatalogLoadError';
  }
}

export type JsonValue =
  | string
  | number
  | boolean
  | JsonValue[]
  | { [key: string]: JsonValue };

export type RowErrors = { [key: string]: JsonValue };

export type DuplicateRow = {
  line: number;
  winnerLine: number;
  upcCode: string;
};
