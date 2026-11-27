export const DEFAULT_CSV_PATH = '../data/productos.csv';

export type LoadCliOptions = {
  file: string;
  json: boolean;
};

export const LOAD_USAGE = `Uso: pnpm run load [-- --file <ruta>] [--json] [--help]

Carga el archivo oficial del catálogo en PostgreSQL.

  --file <ruta>   Archivo CSV a cargar (por defecto ${DEFAULT_CSV_PATH}
                  o la variable CATALOG_CSV_PATH).
  --json          Imprime solo el resumen JSON.
  --help          Muestra esta ayuda.

Códigos de salida:
  0  la transacción se confirmó (incluye filas rechazadas)
  1  fallo de infraestructura: archivo, base de datos o error inesperado
  2  argumentos inválidos
`;
