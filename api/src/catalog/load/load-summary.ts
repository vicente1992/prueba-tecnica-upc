
export type RejectionCode =
  | 'estructura_invalida'
  | 'upc_invalido'
  | 'categoria_requerida'
  | 'subcategoria_requerida'
  | 'subcategoria_no_pertenece'
  | 'fecha_invalida';

export type WarningCode = 'updated_antes_de_added';

export type ImportRowStatus = 'loaded' | 'rejected' | 'duplicate';

export type RowRejection = {
  line: number;
  upc: string | null;
  codes: RejectionCode[];
  detail: string;
};

export type RowWarning = {
  line: number;
  code: WarningCode;
};

export type CatalogCounts = {
  categories: number;
  subcategories: number;
  products: number;
};

export type LoadSummary = {
  file: string;
  rows: {
    total: number;
    loaded: number;
    rejected: number;
    duplicate: number;
  };
  catalog: CatalogCounts;
  created: CatalogCounts;
  users: {
    created: number;
    kept: number;
  };
  rejections: RowRejection[];
  warnings: RowWarning[];
};

export const emptyCatalogCounts = (): CatalogCounts => ({
  categories: 0,
  subcategories: 0,
  products: 0,
});
