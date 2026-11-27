import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parseCatalogCsv } from '../../src/catalog/csv/catalog-csv';

const CSV_PATH = path.resolve(process.cwd(), '../data/productos.csv');
const content = readFileSync(CSV_PATH, 'utf8');

describe('parseCatalogCsv', () => {
  it('lee las 120 filas de datos y numera la primera como línea 2', () => {
    const { rows } = parseCatalogCsv(content);

    expect(rows).toHaveLength(120);
    expect(rows[0].line).toBe(2);
    expect(rows.at(-1)?.line).toBe(121);
    const malformed = rows.filter((row) => row.fields.length !== 9);
    expect(malformed.map((row) => [row.line, row.fields.length])).toEqual([
      [116, 10],
    ]);
  });

  it('conserva las comas dentro de un campo entre comillas', () => {
    const { rows } = parseCatalogCsv(content);
    const row = rows.find((candidate) => candidate.line === 67);

    expect(row?.fields).toHaveLength(9);
    expect(row?.fields[1]).toBe('Galletas de Avena, Pasas y Miel 300g');
    expect(row?.fields[2]).toBe('310341316471');
  });

  it('interpreta las comillas escapadas como parte de la descripción', () => {
    const { rows } = parseCatalogCsv(content);
    const row = rows.find((candidate) => candidate.line === 72);

    expect(row?.fields).toHaveLength(9);
    expect(row?.fields[1]).toBe('Agua "Premium" Alcalina 600ml');
  });

  it('rechaza una cabecera desconocida', () => {
    expect(() => parseCatalogCsv('Id,Nombre,Upc\n1,Algo,123456789012\n')).toThrow(
      /Cabecera inesperada/,
    );
  });

  it('acepta un archivo sin filas de datos', () => {
    const header =
      'Id,UpcDescription,UpcCode,CategoryCode,SubCategoryCode,DateAdded,UpdatedDate,AddedBy,ModifiedBy';

    expect(parseCatalogCsv(`${header}\n`).rows).toEqual([]);
  });
});
