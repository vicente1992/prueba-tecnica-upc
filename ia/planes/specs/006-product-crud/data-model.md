# Data Model: Gestión de productos (CRUD)

**Feature**: `006-product-crud` | **Date**: 2026-11-27

Esta historia **no crea ni modifica el esquema**. Todo lo que sigue se apoya en tablas ya existentes (features 001 y 002). No hay migración. Lo nuevo son los modelos de petición, las reglas que el servidor aplica antes de escribir y los estados de la pantalla.

## Entidades de persistencia (sin cambios)

| Tabla | Rol en esta feature | Notas |
|---|---|---|
| `products` | Producto creado, editado o eliminado | `id Int @id @default(autoincrement())`, `upcCode String @unique @db.Char(12)` con `CHECK` de 12 dígitos, `upcDescription String?`, `subcategoryCode VarChar(16)` FK, `dateAdded Timestamptz(0)`, `updatedDate Timestamptz(0)`, `addedBy VarChar(120)`, `modifiedBy VarChar(120)` |
| `subcategories` | Valida que la subcategoría exista y pertenezca a la categoría declarada; puebla el desplegable | `code` PK, `name`, `categoryCode` FK con `onDelete: Restrict` |
| `categories` | Puebla el desplegable de categorías | `code` PK, `name` |
| `users` | Origen de `addedBy`/`modifiedBy` | El `username` del `SessionUser` que adjunta la autenticación |

Relación recorrida al escribir: `products → subcategories → categories`. Un producto pertenece a exactamente una subcategoría, y esa subcategoría pertenece a exactamente una categoría; el cuerpo declara ambas y el servidor comprueba la coherencia.

## Modelo de petición

### `ProductWriteDto` — cuerpo de `POST`, `PUT` y `PATCH`

| Campo | Tipo JSON | Obligatorio | Regla de forma | Destino |
|---|---|---|---|---|
| `upcCode` | `string` | Sí | `/^\d{12}$/`; se conserva como texto, incluidos los ceros a la izquierda | `products.upc_code` |
| `upcDescription` | `string \| null` | No | Texto; la cadena vacía se normaliza a `null` | `products.upc_description` |
| `categoryCode` | `string` | Sí | Texto no vacío; se normaliza con `normalizeCode` (recorte y mayúsculas) | Sólo se valida contra la subcategoría; no se almacena |
| `subCategoryCode` | `string` | Sí | Texto no vacío; se normaliza con `normalizeCode` | `products.subcategory_code` |

Campos de auditoría (`dateAdded`, `addedBy`, `updatedDate`, `modifiedBy`) y cualquier otro campo desconocido se descartan por el `whitelist` del `ValidationPipe` global. El formulario no los pide, no los muestra y no los envía: los fija el servidor.

### Payload del Front

`front/lib/products-contract.ts` declara el mismo cuerpo con los mismos nombres y tipos, más la guarda que lo consume. La asimetría con la respuesta (`subCategoryCode` al enviar, `subcategoryCode` al leer) queda fijada en el contrato.

## Modelos de respuesta

Las tres rutas de escritura responden con `ProductDetail` de la feature 005 (mismos campos y tipos: `id`, `upcCode`, `upcDescription`, `categoryCode`, `categoryName`, `subcategoryCode`, `subcategoryName`, `dateAdded`, `updatedDate`, `addedBy`, `modifiedBy`). No se agrega un modelo nuevo: después de escribir, el servidor devuelve la fila leída con la misma selección del detalle.

`DELETE` no devuelve cuerpo (`204`).

Las rutas de categorías devuelven los modelos de consulta ya existentes:

| Modelo | Campos |
|---|---|
| `CategorySummary` | `code`, `name`, `subcategoryCount` |
| `SubcategorySummary` | `code`, `name`, `categoryCode` |

## Reglas de validación y escritura

| Caso | Regla | Resultado |
|---|---|---|
| `upcCode` ausente, vacío, con letras, con espacios o de longitud distinta de 12 | `class-validator` | `400` con mensaje que nombra `upcCode` |
| `categoryCode` o `subCategoryCode` ausentes o vacíos | `class-validator` | `400` con mensaje que nombra el campo |
| `upcDescription` ausente o `null` | Permitido | Se guarda `NULL` |
| `upcDescription` cadena vacía | Permitido | Se normaliza a `NULL` |
| `upcCode` ya usado por otro producto (crear, o editar otro producto) | Pre-chequeo y restricción `UNIQUE` | `409 UPC_ALREADY_EXISTS`, sin escribir |
| Subcategoría inexistente | Consulta a `subcategories` | `400 INVALID_CATEGORY_COMBINATION` |
| Subcategoría existente pero de otra categoría | Comparación con `subcategories.category_code` | `400 INVALID_CATEGORY_COMBINATION` |
| Producto inexistente al editar o eliminar | Consulta previa / conteo del borrado | `404 PRODUCT_NOT_FOUND` |
| Sin credencial utilizable | Autenticación | `401 INVALID_CREDENTIALS` |
| Rol `manager` en cualquier escritura | Guarda por método | `403 FORBIDDEN`, catálogo sin cambios |
| `GET /products/:id/delete` | Ruta no registrada | `404` |

## Reglas de auditoría

| Operación | `dateAdded` | `updatedDate` | `addedBy` | `modifiedBy` |
|---|---|---|---|---|
| Crear | Reloj del servidor | Reloj del servidor | `session.username` | `session.username` |
| Editar | Sin cambios | Reloj del servidor | Sin cambios | `session.username` |
| Eliminar | La fila desaparece | La fila desaparece | — | — |

`updatedDate` se almacena con precisión de segundos (`Timestamptz(0)`): una edición dentro del mismo segundo que la creación conserva el mismo valor. La prueba que demuestra el refresco espera más de un segundo y lo deja explícito.

## Estados del formulario (Front)

```text
cerrado → creando            (botón "Nuevo producto", sólo admin)
cerrado → editando           (acción de fila, sólo admin)
creando/editando → enviando  (handleSubmit válido)
enviando → cerrado           (201/200; la pantalla recarga el listado)
enviando → creando/editando  (400/409/403/5xx; el modal sigue abierto con el motivo)
creando/editando → cerrado   (cancelar o Esc; no se escribe nada)
```

## Estados de la pantalla (Front)

```text
listo → recargando → listo        (después de una mutación exitosa)
listo → confirmando-borrado       (acción "Eliminar" de una fila)
confirmando-borrado → listo       (cancelar; nada cambia)
confirmando-borrado → recargando  (204; la fila desaparece del listado)
```

`vacio` y `error` siguen siendo los de la feature 005. La pantalla muestra los controles de escritura sólo cuando `session.role === 'admin'`; el servidor decide en cada petición y una petición fabricada de `manager` recibe `403`.
