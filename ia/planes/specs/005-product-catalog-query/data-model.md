# Data Model: Consulta del catálogo de productos

**Feature**: `005-product-catalog-query` | **Date**: 2026-11-27

Esta historia **no crea ni modifica el esquema**. Todo lo que sigue es lectura sobre tablas ya existentes (features 001 y 002). No hay migración, no hay transiciones de estado y no hay datos que se escriban.

## Entidades de persistencia (sin cambios)

| Tabla | Rol en esta feature | Notas |
|---|---|---|
| `products` | Fuente del listado y del detalle | `id Int @id @default(autoincrement())`, `upcCode String @unique @db.Char(12)`, `upcDescription String?`, `subcategoryCode`, `dateAdded Timestamptz(0)`, `updatedDate Timestamptz(0)`, `addedBy VarChar(120)`, `modifiedBy VarChar(120)` |
| `subcategories` | Nombre y categoría del producto | `code` PK, `name`, `categoryCode` FK con `onDelete: Restrict` |
| `categories` | Nombre legible de la categoría | `code` PK, `name` |

Relación recorrida en cada consulta: `products → subcategories → categories` con un solo `include` anidado. Un producto pertenece a exactamente una subcategoría (principio III de la constitución), así que no hay caso "producto huérfano" que la consulta deba tolerar: la FK es obligatoria.

## Modelos de respuesta

### `ProductSummary` — elemento de `GET /products`

| Campo | Tipo JSON | Origen | Regla |
|---|---|---|---|
| `id` | `number` | `products.id` | Identificador interno; es la clave del enlace al detalle. No se muestra en la tabla |
| `upcCode` | `string` | `products.upcCode` | 12 dígitos como texto; conserva ceros a la izquierda (`010433218194`) |
| `upcDescription` | `string \| null` | `products.upcDescription` | `null` se transporta tal cual; la pantalla decide cómo indicar la ausencia |
| `categoryCode` | `string` | `subcategories.categoryCode` | Código normalizado |
| `categoryName` | `string` | `categories.name` | Texto legible |
| `subcategoryCode` | `string` | `products.subcategoryCode` | Código normalizado |
| `subcategoryName` | `string` | `subcategories.name` | Texto legible |
| `dateAdded` | `string` | `products.dateAdded` | ISO 8601 UTC sin milisegundos (`2026-02-28T00:00:00Z`) |
| `updatedDate` | `string` | `products.updatedDate` | ISO 8601 UTC sin milisegundos |

### `ProductDetail` — cuerpo de `GET /products/:id`

Extiende `ProductSummary` (mismos campos, mismos tipos) y agrega:

| Campo | Tipo JSON | Origen |
|---|---|---|
| `addedBy` | `string` | `products.addedBy` |
| `modifiedBy` | `string` | `products.modifiedBy` |

La relación de herencia se implementa en TypeScript como `ProductDetail = ProductSummary & { addedBy: string; modifiedBy: string }`, no como consulta distinta: el detalle es la misma fila con dos columnas más.

## Reglas de validación

| Entrada | Regla | Resultado |
|---|---|---|
| `id` de ruta numérico y existente | Se consulta por PK | `200` con `ProductDetail` |
| `id` numérico inexistente | La consulta no devuelve fila | `404` `PRODUCT_NOT_FOUND` |
| `id` no numérico (`abc`, `1.5`, `-1`, vacío) | Se rechaza antes de tocar la base | `404` `PRODUCT_NOT_FOUND` |
| Sin cabecera `Authorization` utilizable | Lo resuelve la guarda de autenticación | `401` `INVALID_CREDENTIALS` |
| Rol `manager` o `admin` | Método `GET` está permitido por la guarda | Continúa |
| Cualquier método de escritura | Fuera del alcance de esta historia | Lo resuelve la guarda; las rutas no existen todavía (ver contrato) |

`-1` y `1.5` entran en "no numérico" a propósito: el identificador es un entero positivo autoincremental, y aceptar negativos obligaría a distinguir "válido pero vacío" de "inválido" sin ganar nada.

## Estados de la pantalla (Front)

No son entidades de datos, pero condicionan los hooks:

```text
cargando → listo        (respuesta 200 con al menos un producto)
cargando → vacio        (respuesta 200 con arreglo vacío)
cargando → error        (401 sesión vencida, 403, 5xx, sin conexión)
cargando → no-encontrado (sólo detalle, 404)
```

`vacio` y `no-encontrado` son estados distintos con mensajes distintos: un catálogo sin productos no es un producto inexistente.
