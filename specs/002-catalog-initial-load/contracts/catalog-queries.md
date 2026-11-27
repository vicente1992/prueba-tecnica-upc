# Contrato: consultas de navegación del catálogo

**Feature**: `002-catalog-initial-load`

Capa de servicio en `api/src/catalog/queries/catalog-queries.ts`. Esta feature **no expone endpoints**: los `GET /categories` y `GET /categories/:categoryCode/subcategories` del enunciado se montan encima de estas funciones cuando HU-03 aporte las guardas. Documentado en `README.md` para que no parezca un olvido.

## `listCategories()`

Devuelve todas las categorías ordenadas por código, con la cantidad de subcategorías.

```ts
type CategorySummary = {
  code: string;
  name: string;
  subcategoryCount: number;
};
```

## `listSubcategories(categoryCode: string)`

Devuelve las subcategorías de una categoría, ordenadas por código. Código inexistente o sin subcategorías devuelve arreglo vacío: el escenario 4 de US2 pide lista vacía, no error.

```ts
type SubcategorySummary = {
  code: string;
  name: string;
  categoryCode: string;
};
```

## `listProductsBySubcategory(subcategoryCode: string)`

Devuelve los productos de una subcategoría junto con la categoría a la que pertenece, ordenados por UPC. Es la segunda consulta de SC-005.

```ts
type ProductSummary = {
  upcCode: string;          // string de 12 caracteres, nunca number
  upcDescription: string | null;
  subcategoryCode: string;
  categoryCode: string;
  dateAdded: string;        // ISO 8601 UTC con Z
  updatedDate: string;      // ISO 8601 UTC con Z
  addedBy: string;
  modifiedBy: string;
};
```

## Reglas

1. Las fechas salen como ISO 8601 UTC con `Z`, nunca como objeto `Date` serializado a gusto del runtime.
2. `upcCode` viaja como string: convertirlo a número reintroduce el bug del cero inicial.
3. Toda lista vacía es `[]`, nunca `null` ni excepción.
4. Las consultas son de solo lectura: no escriben ni bloquean.
5. El orden es determinista (por código / UPC) para que las pruebas y la tabla del Front sean estables.
