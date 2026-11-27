# Data Model: Carga inicial del catálogo

**Feature**: `002-catalog-initial-load` | **Date**: 2026-11-27

Reutiliza el esquema de `001-database-setup`. No se agregan tablas ni columnas: `import_rows` ya existe y es la pieza que esta feature usa a fondo.

## Entidades persistentes

### `categories`

| Campo | Tipo | Regla |
|---|---|---|
| `code` | `varchar(16)` PK | Código normalizado a mayúsculas y sin espacios (`BEB`, `LAC`, `LIM`, `PAN`, `SNK`) |
| `name` | `varchar(120)` | Igual al código: el archivo no trae nombres |

### `subcategories`

| Campo | Tipo | Regla |
|---|---|---|
| `code` | `varchar(16)` PK | Normalizado; único en todo el catálogo |
| `name` | `varchar(120)` | Igual al código |
| `category_code` | `varchar(16)` FK → `categories.code` | `ON DELETE RESTRICT`, `ON UPDATE CASCADE`; índice |

### `products`

| Campo | Tipo | Regla |
|---|---|---|
| `id` | `serial` PK | Interno, no aparece en el archivo |
| `upc_code` | `char(12)` UNIQUE | `CHECK (upc_code ~ '^[0-9]{12}$')`; conserva ceros iniciales |
| `upc_description` | `text` NULL | Puede venir vacío (fila 111) |
| `subcategory_code` | `varchar(16)` FK → `subcategories.code` | `ON DELETE RESTRICT`; índice |
| `date_added` | `timestamptz(0)` | Trigger `BEFORE INSERT` y `DEFAULT now()`; el archivo no la define |
| `updated_date` | `timestamptz(0)` | Trigger `BEFORE INSERT`/`BEFORE UPDATE` y `DEFAULT now()` |
| `added_by` / `modified_by` | `varchar(120)` | Del archivo; si viene vacío, `import` |

Sin `category_code`: la categoría se deriva de la subcategoría. Es la decisión que hace imposible una clasificación inconsistente a nivel de esquema.

### `users`

Sin cambios. La carga reutiliza `seedUsers()` de `001-database-setup` (`admin@prueba.local` / `manager@prueba.local`, bcrypt costo 10).

### `import_rows` — la evidencia

| Campo | Tipo | Regla |
|---|---|---|
| `id` | `serial` PK | — |
| `line_number` | `integer` UNIQUE | Línea del archivo; la cabecera es la 1, los datos empiezan en la 2 |
| `raw` | `jsonb` | La fila tal como la leyó el parser: objeto por columna cuando hay 9 campos, arreglo posicional cuando no |
| `status` | `ImportStatus` | `loaded` \| `rejected` \| `duplicate` |
| `errors` | `jsonb` NULL | Lista de `{ code, detail }`; NULL cuando `status = loaded` |
| `created_at` | `timestamptz(0)` | `now()` |

## Mapeo del archivo

| Columna | Destino | Validación | Motivo de rechazo |
|---|---|---|---|
| `Id` | solo `import_rows.raw` | Ninguna: se conserva como vino | — |
| `UpcDescription` | `products.upc_description` | Ninguna; vacío se acepta | — |
| `UpcCode` | `products.upc_code` | `trim` y `^\d{12}$` | `upc_invalido` |
| `CategoryCode` | `categories.code` | No vacío tras normalizar | `categoria_requerida` |
| `SubCategoryCode` | `subcategories.code` | No vacío y perteneciente a la categoría | `subcategoria_requerida`, `subcategoria_no_pertenece` |
| `DateAdded` | validación + `import_rows.raw` | Formato `YYYY-MM-DDTHH:mm:ssZ` y fecha existente | `fecha_invalida` |
| `UpdatedDate` | validación, dirime duplicados, `import_rows.raw` | Ídem; puede ser anterior a `DateAdded` (advertencia) | `fecha_invalida` |
| `AddedBy` | `products.added_by` | Vacío → `import` | — |
| `ModifiedBy` | `products.modified_by` | Vacío → `import` | — |
| — | estructura | Exactamente 9 campos | `estructura_invalida` |

## Ciclo de vida de una fila

```text
leída → estructura válida? ──no──→ rejected(estructura_invalida)
   │
   ├─ UPC válido? ──no──→ rejected(upc_invalido)
   ├─ categoría presente? ──no──→ rejected(categoria_requerida)
   ├─ subcategoría presente? ──no──→ rejected(subcategoria_requerida)
   ├─ fechas válidas? ──no──→ rejected(fecha_invalida)
   └─ subcategoría ∈ categoría? ──no──→ rejected(subcategoria_no_pertenece)
                                        │
                                   ¿UPC repetido en el archivo?
                                    ├─ sí, no es el más reciente → duplicate
                                    └─ no, o es el más reciente   → loaded
```

Estados de `import_rows.status`: `loaded` (entró al catálogo), `rejected` (no entró, con motivo), `duplicate` (perdió contra otra fila del mismo UPC).

## Invariantes

| # | Invariante | Cómo se garantiza |
|---|---|---|
| I1 | Toda línea de datos tiene exactamente una fila en `import_rows` | `upsert` por `line_number` dentro de la transacción |
| I2 | `loaded + rejected + duplicate = filas de datos del archivo` | El resumen se calcula de los estados escritos, no de contadores en memoria |
| I3 | Todo producto tiene subcategoría existente | FK `RESTRICT` + inserción de subcategorías antes que productos |
| I4 | Toda subcategoría tiene una única categoría padre | `subcategories.code` es PK; el mapa se construye con el primer par válido |
| I5 | Ningún producto queda huérfano | Imposible por FK; además `products` no guarda categoría |
| I6 | El UPC conserva sus 12 caracteres | `char(12)` + `CHECK`, y el parser nunca convierte la columna a número |
| I7 | Reejecutar no cambia los totales | `skipDuplicates` en el catálogo y `upsert` en `import_rows` |
| I8 | Una falla no deja catálogo parcial | Una sola transacción: cualquier excepción revierte todo |

## Volumen esperado tras una carga

| Tabla | Filas |
|---|---|
| `categories` | 5 |
| `subcategories` | 17 |
| `products` | 109 |
| `import_rows` | 120 (109 `loaded`, 9 `rejected`, 2 `duplicate`) |
| `users` | 2 |

## Consultas de navegación

- Categoría → subcategorías: `subcategories WHERE category_code = $1 ORDER BY code`.
- Subcategoría → productos + categoría: `products WHERE subcategory_code = $1 ORDER BY upc_code` con `subcategory.category_code` incluido.
- Categoría sin subcategorías devuelve `[]`, nunca error (escenario 4 de US2).
