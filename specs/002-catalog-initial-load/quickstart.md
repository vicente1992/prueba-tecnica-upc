# Quickstart: validar la carga inicial

**Feature**: `002-catalog-initial-load`

Escenarios ejecutables, en orden. Cada uno asume el entorno de `README.md`: base levantada con `docker compose up -d` y `cd api && pnpm install`.

## Escenario 1 — Catálogo vacío termina poblado

```bash
cd api
pnpm run load
```

**Esperado**: exit 0 y un resumen con `rows.total = 120`, `rows.loaded = 109`, `rows.rejected = 9`, `rows.duplicate = 2`, `catalog` con `5/17/109` y `users.created = 2` si las cuentas no existían.

```bash
docker exec prueba-upc-db psql -U prueba -d productos_upc -c \
  "select (select count(*) from categories) c, (select count(*) from subcategories) s, (select count(*) from products) p;"
```

**Esperado**: `5 | 17 | 109`.

## Escenario 2 — Segunda ejecución no cambia nada

```bash
cd api && pnpm run load
```

**Esperado**: exit 0, `created` en `0/0/0`, `catalog` sigue en `5/17/109`. El total de `import_rows` sigue en 120 (se actualizan, no se duplican).

## Escenario 3 — Toda fila está contabilizada

```bash
docker exec prueba-upc-db psql -U prueba -d productos_upc -c \
  "select status, count(*) from import_rows group by status order by status;"
```

**Esperado**: `duplicate | 2`, `loaded | 109`, `rejected | 9`.

```bash
docker exec prueba-upc-db psql -U prueba -d productos_upc -c \
  "select line_number, errors from import_rows where status = 'rejected' order by line_number;"
```

**Esperado**: nueve filas, una por cada caso conocido (UPC con letra, notación científica, categoría/subcategoría vacías, membresía inconsistente, fechas inválidas, columnas corridas, UPC de 11 dígitos).

## Escenario 4 — El cero inicial sobrevive

```bash
docker exec prueba-upc-db psql -U prueba -d productos_upc -c \
  "select upc_code, length(upc_code) from products where upc_code like '010%';"
```

**Esperado**: `010433218194 | 12`. Si aparece `1043218194`, el UPC se guardó como número y hay que arreglar el mapeo, no el dato.

## Escenario 5 — Reconstrucción desde cero

```bash
docker compose down -v && docker compose up -d
cd api && pnpm run db:setup && pnpm run load
```

**Esperado**: mismos totales que el escenario 1, en menos de 5 minutos de reloj.

## Escenario 6 — Navegación Categoría → Subcategoría → Producto

Con la API y el catálogo cargados, desde `api/`:

```bash
docker exec prueba-upc-db psql -U prueba -d productos_upc -c \
  "select c.code as categoria, s.code as subcategoria, count(p.id) as productos
     from categories c
     join subcategories s on s.category_code = c.code
     left join products p on p.subcategory_code = s.code
    group by 1,2 order by 1,2;"
```

**Esperado**: 17 filas; ninguna categoría con productos fuera de su árbol, ningún producto sin subcategoría (`select count(*) from products p left join subcategories s on s.code = p.subcategory_code where s.code is null` → `0`).

La misma navegación desde la capa de servicio se prueba en `api/test/catalog/initial-load.e2e-spec.ts`, porque esta feature no expone endpoints.

## Referencias

- Contrato del comando: [contracts/load-cli.md](./contracts/load-cli.md)
- Consultas: [contracts/catalog-queries.md](./contracts/catalog-queries.md)
- Esquema y ciclo de vida de la fila: [data-model.md](./data-model.md)
