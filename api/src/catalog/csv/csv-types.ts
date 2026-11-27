
export type RawCsvRow = {
  line: number;
  fields: string[];
};

export type ParsedCatalogCsv = {
  rows: RawCsvRow[];
};
