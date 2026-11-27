import 'dotenv/config';
import path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  CatalogLoadError,
  loadCatalog,
} from '../catalog/load/catalog-loader';
import type { LoadSummary } from '../catalog/load/load-summary';
import { PrismaClient } from '../generated/prisma/client';
import {
  DEFAULT_CSV_PATH,
  LOAD_USAGE,
  type LoadCliOptions,
} from './cli-options';

function parseArguments(argv: string[]): LoadCliOptions | null {
  let file = process.env.CATALOG_CSV_PATH ?? DEFAULT_CSV_PATH;
  let json = false;

  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];

    if (argument === '--help' || argument === '-h') {
      return null;
    }
    // pnpm forwards its own `--` separator to the script arguments.
    if (argument === '--') {
      continue;
    }
    if (argument === '--json') {
      json = true;
      continue;
    }
    if (argument === '--file') {
      const value = argv[index + 1];
      if (!value) {
        throw new Error('El argumento --file necesita una ruta.');
      }
      file = value;
      index += 1;
      continue;
    }
    throw new Error(`Argumento desconocido: ${argument}`);
  }

  return { file: path.resolve(process.cwd(), file), json };
}

function printSummary(summary: LoadSummary): void {
  const { rows, catalog, created, users } = summary;

  console.log(`Archivo: ${summary.file}`);
  console.log(
    `Filas: ${rows.total} total · ${rows.loaded} cargadas · ${rows.rejected} rechazadas · ${rows.duplicate} duplicadas`,
  );
  console.log(
    `Catálogo: ${catalog.categories} categorías · ${catalog.subcategories} subcategorías · ${catalog.products} productos`,
  );
  console.log(
    `Creado en esta ejecución: ${created.categories} categorías · ${created.subcategories} subcategorías · ${created.products} productos`,
  );
  console.log(
    `Usuarios: ${users.created} creados · ${users.kept} ya existentes`,
  );

  if (summary.rejections.length > 0) {
    console.log('Filas rechazadas:');
    for (const rejection of summary.rejections) {
      console.log(
        `  línea ${rejection.line}: ${rejection.codes.join(', ')}`,
      );
    }
  }

  if (summary.warnings.length > 0) {
    console.log('Advertencias:');
    for (const warning of summary.warnings) {
      console.log(`  línea ${warning.line}: ${warning.code}`);
    }
  }
}

async function main(): Promise<number> {
  let options: LoadCliOptions | null;

  try {
    options = parseArguments(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    console.error(LOAD_USAGE);
    return 2;
  }

  if (!options) {
    console.log(LOAD_USAGE);
    return 0;
  }

  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_URL no está definida: revisá api/.env');
    return 1;
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const summary = await loadCatalog(prisma, options.file);

    if (options.json) {
      console.log(JSON.stringify(summary, null, 2));
    } else {
      printSummary(summary);
    }
    return 0;
  } catch (error) {
    if (error instanceof CatalogLoadError) {
      console.error(error.message);
    } else {
      console.error(
        'La carga inicial falló:',
        error instanceof Error ? error.message : error,
      );
    }
    console.error('La transacción se revirtió: el catálogo quedó intacto.');
    return 1;
  } finally {
    await prisma.$disconnect();
  }
}

main()
  .then((code) => {
    process.exitCode = code;
  })
  .catch((error: unknown) => {
    console.error('Error inesperado:', error);
    process.exitCode = 1;
  });
