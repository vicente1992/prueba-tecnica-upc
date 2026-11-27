# Contrato de la base — invariantes que otros módulos pueden asumir

Este documento fija lo que la capa de persistencia garantiza por sí sola, sin depender de la API. Las features de carga, CRUD y autenticación se apoyan en estas garantías.

## Invariantes

| # | Invariante | Mecanismo | Violación |
|---|---|---|---|
| I1 | No existen dos productos con el mismo UPC | `products_upc_code_key` (UNIQUE) | SQLSTATE `23505` |
| I2 | Todo UPC tiene exactamente 12 dígitos | `products_upc_code_format` (CHECK) | SQLSTATE `23514` |
| I3 | El UPC conserva sus ceros iniciales | `char(12)` | — (el tipo no normaliza) |
| I4 | Todo producto pertenece a una subcategoría existente | FK `products.subcategory_code` | SQLSTATE `23503` |
| I5 | Toda subcategoría pertenece a una categoría existente | FK `subcategories.category_code` | SQLSTATE `23503` |
| I6 | La categoría de un producto es siempre la de su subcategoría | No hay columna `category_code` en `products` | — (estructural) |
| I7 | `upc_code` y `subcategory_code` nunca son nulos | `NOT NULL` | SQLSTATE `23502` |
| I8 | No hay dos usuarios con el mismo nombre | `users_username_key` (UNIQUE) | SQLSTATE `23505` |
| I9 | La contraseña no es legible en texto plano | `password_hash` con bcrypt, 60 caracteres | — |
| I10 | Las fechas se guardan en UTC con precisión de segundos | `timestamptz(0)` | — |
| I11 | Cada línea del archivo de origen tiene un registro | `import_rows.line_number` UNIQUE NOT NULL | SQLSTATE `23505` si se repite |
| I12 | Ninguna fila del archivo se pierde aunque se rechace | `import_rows.raw` NOT NULL + `status` + `errors` | — |

## Reglas de lectura que la API debe respetar

- **Fechas**: se devuelven como ISO 8601 con `Z` (`2026-01-15T14:30:00Z`). `timestamptz(0)` no tiene fracciones, así que la serialización no necesita truncar.
- **UPC**: se devuelve como `String` de 12 caracteres. Nunca convertirlo a número en el Front ni en la API: rompe I3.
- **Descripción**: `upc_description` puede ser `NULL`. La API debe tratarlo como cadena vacía al serializar, no como ausencia de campo.
- **Categoría**: se obtiene por la subcategoría. Si la API recibe `categoryCode`, lo usa solo para validar coherencia y responde `422` cuando no coincide; no se persiste.

## Lo que la base NO garantiza (y debe cubrir la API)

- Que `date_added` y `updated_date` sean coherentes entre sí (`updated_date >= date_added`): el origen trae un caso invertido y la decisión es aceptarlo con advertencia.
- Que `added_by` y `modified_by` correspondan a usuarios reales: el enunciado exige aceptar los valores que envía el Front.
- Que `subcategory_code` exista al momento de recibir la petición: la FK lo rechaza con `23503` y la API debe traducirlo a `422`.
- Que un producto no exista antes de borrarlo: depende de la API (`404`).

## Errores a traducir por la API

| SQLSTATE | Situación | Respuesta esperada |
|---|---|---|
| `23505` | UPC duplicado o username duplicado | `409` |
| `23514` | UPC con formato inválido | `400` |
| `23503` | Subcategoría o categoría inexistente | `422` |
| `23502` | Campo obligatorio ausente | `400` |

La API no debe exponer el mensaje crudo de Postgres: lo registra en el log y devuelve un mensaje propio, según la decisión de la feature de productos.
