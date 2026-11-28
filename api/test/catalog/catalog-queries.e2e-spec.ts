import 'dotenv/config';
import path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { loadCatalog } from '../../src/catalog/load/catalog-loader';
import { CategoriesRepository } from '../../src/catalog/categories.repository';
import { ProductsRepository } from '../../src/catalog/products.repository';
import { PrismaClient } from '../../src/generated/prisma/client';
import type { PrismaService } from '../../src/prisma/prisma.service';


const CSV_PATH = path.resolve(process.cwd(), '../data/productos.csv');
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

const connectionString = process.env.DATABASE_URL as string;
if (!connectionString) {
  throw new Error('DATABASE_URL no está definida: revisá api/.env');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const categoryRepository = new CategoriesRepository(
  prisma as unknown as PrismaService,
);
const productRepository = new ProductsRepository(
  prisma as unknown as PrismaService,
);

beforeAll(async () => {
  await loadCatalog(prisma, CSV_PATH);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('consultas de navegación del catálogo', () => {
  it('lista las 5 categorías ordenadas con su cantidad de subcategorías', async () => {
    const categories = await categoryRepository.listCategories();

    expect(categories.map((category) => category.code)).toEqual([
      'BEB',
      'LAC',
      'LIM',
      'PAN',
      'SNK',
    ]);
    expect(
      categories.reduce((total, category) => total + category.subcategoryCount, 0),
    ).toBe(17);
    for (const category of categories) {
      expect(category.name).toBe(category.code);
      expect(category.subcategoryCount).toBeGreaterThan(0);
    }
  });

  it('devuelve solo las subcategorías de la categoría pedida', async () => {
    const subcategories = await categoryRepository.listSubcategories('BEB');

    expect(subcategories.length).toBeGreaterThan(0);
    expect(subcategories.map((subcategory) => subcategory.code)).toEqual(
      subcategories.map((subcategory) => subcategory.code).sort(),
    );
    for (const subcategory of subcategories) {
      expect(subcategory.categoryCode).toBe('BEB');
    }
  });

  it('normaliza el código de categoría recibido', async () => {
    const upper = await categoryRepository.listSubcategories('BEB');
    const lower = await categoryRepository.listSubcategories('  beb ');

    expect(lower).toEqual(upper);
  });

  it('devuelve arreglo vacío cuando la categoría no existe', async () => {
    await expect(categoryRepository.listSubcategories('NO-EXISTE')).resolves.toEqual([]);
  });

  it('devuelve los productos de una subcategoría con su categoría', async () => {
    const products = await productRepository.listProductsBySubcategory('BEB-JUG');

    expect(products).toHaveLength(11);
    for (const product of products) {
      expect(product.upcCode).toHaveLength(12);
      expect(typeof product.upcCode).toBe('string');
      expect(product.subcategoryCode).toBe('BEB-JUG');
      expect(product.categoryCode).toBe('BEB');
      expect(product.dateAdded).toMatch(ISO_UTC);
      expect(product.updatedDate).toMatch(ISO_UTC);
      expect(product.addedBy.length).toBeGreaterThan(0);
      expect(product.modifiedBy.length).toBeGreaterThan(0);
      expect(
        product.upcDescription === null ||
          typeof product.upcDescription === 'string',
      ).toBe(true);
    }
    expect(products.map((product) => product.upcCode)).toEqual(
      products.map((product) => product.upcCode).sort(),
    );
  });

  it('preserva el cero inicial del UPC al consultar', async () => {
    const product = await prisma.product.findUnique({
      where: { upcCode: '010433218194' },
      select: { subcategoryCode: true },
    });
    expect(product).not.toBeNull();

    const products = await productRepository.listProductsBySubcategory(
      product!.subcategoryCode,
    );
    const leadingZero = products.find(
      (candidate) => candidate.upcCode === '010433218194',
    );

    expect(leadingZero).toBeDefined();
    expect(leadingZero!.upcCode).toHaveLength(12);
  });

  it('no deja productos huérfanos en la jerarquía', async () => {
    const categories = await categoryRepository.listCategories();

    let counted = 0;
    for (const category of categories) {
      const subcategories = await categoryRepository.listSubcategories(category.code);
      expect(subcategories).toHaveLength(category.subcategoryCount);

      for (const subcategory of subcategories) {
        const products = await productRepository.listProductsBySubcategory(subcategory.code);
        for (const product of products) {
          expect(product.categoryCode).toBe(category.code);
        }
        counted += products.length;
      }
    }

    expect(counted).toBe(109);
    expect(await prisma.product.count()).toBe(109);
  });
});

describe('consulta del catálogo completo', () => {
  it('devuelve los 109 productos ordenados por identificador', async () => {
    const products = await productRepository.listProducts();

    expect(products).toHaveLength(109);
    expect(products.map((product) => product.id)).toEqual(
      products.map((product) => product.id).sort((a, b) => a - b),
    );
  });

  it('incluye los nueve campos de la lista con la jerarquía resuelta', async () => {
    const [product] = await productRepository.listProducts();

    expect(typeof product.id).toBe('number');
    expect(product.upcCode).toHaveLength(12);
    expect(typeof product.upcCode).toBe('string');
    expect(
      product.upcDescription === null ||
        typeof product.upcDescription === 'string',
    ).toBe(true);
    expect(product.categoryCode.length).toBeGreaterThan(0);
    expect(product.categoryName.length).toBeGreaterThan(0);
    expect(product.subcategoryCode.length).toBeGreaterThan(0);
    expect(product.subcategoryName.length).toBeGreaterThan(0);
    expect(product.dateAdded).toMatch(ISO_UTC);
    expect(product.updatedDate).toMatch(ISO_UTC);
  });

  it('no duplica ni omite productos respecto de la tabla', async () => {
    const products = await productRepository.listProducts();
    const stored = await prisma.product.findMany({ select: { id: true } });

    expect(new Set(products.map((product) => product.id)).size).toBe(products.length);
    expect(products.map((product) => product.id).sort((a, b) => a - b)).toEqual(
      stored.map((product) => product.id).sort((a, b) => a - b),
    );
  });

  it('preserva el cero inicial del UPC en la lista', async () => {
    const products = await productRepository.listProducts();
    const leadingZero = products.find(
      (product) => product.upcCode === '010433218194',
    );

    expect(leadingZero).toBeDefined();
  });

  it('encuentra un producto por identificador con sus campos de auditoría', async () => {
    const [first] = await productRepository.listProducts();
    const product = await productRepository.findProductById(first.id);

    expect(product).not.toBeNull();
    expect(product!.id).toBe(first.id);
    expect(product!.upcCode).toBe(first.upcCode);
    expect(product!.categoryName).toBe(first.categoryName);
    expect(product!.subcategoryName).toBe(first.subcategoryName);
    expect(product!.addedBy.length).toBeGreaterThan(0);
    expect(product!.modifiedBy.length).toBeGreaterThan(0);
    expect(product!.dateAdded).toMatch(ISO_UTC);
    expect(product!.updatedDate).toMatch(ISO_UTC);
  });

  it('devuelve null cuando el identificador no existe', async () => {
    await expect(productRepository.findProductById(999999)).resolves.toBeNull();
  });
});
