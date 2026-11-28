# Contrato: API de escritura de productos

**Feature**: `006-product-crud` | **Date**: 2026-11-27

Base: `http://localhost:3001`. Autenticación: `Authorization: Bearer <accessToken>` en todas las rutas. Según la guarda por método de la feature 003, las tres rutas de escritura son sólo para `admin`; un `manager` autenticado recibe `403` aunque fabrique la petición a mano. La credencial **no** viaja en el cuerpo: un campo `token` se descarta y no cambia el resultado.

Los tres verbos de escritura reciben el mismo cuerpo:

| Campo | Tipo | Obligatorio | Regla |
|---|---|---|---|
| `upcCode` | `string` | Sí | Exactamente 12 dígitos; se conserva como texto |
| `upcDescription` | `string \| null` | No | La cadena vacía se guarda como `null` |
| `categoryCode` | `string` | Sí | Código existente; se normaliza |
| `subCategoryCode` | `string` | Sí | Subcategoría existente y perteneciente a `categoryCode` |

`dateAdded`, `addedBy`, `updatedDate` y `modifiedBy` no forman parte del cuerpo de la petición: el formulario nunca los envía, el `ValidationPipe` los descarta si llegan y el servidor los escribe en la base con su reloj y la sesión autenticada. La respuesta usa `subcategoryCode` (una sola palabra), nombre ya publicado por la feature 005; la petición usa `subCategoryCode`, nombre del enunciado. La asimetría es deliberada y está registrada en README e `ia/README.md`.

## `POST /products`

### 201 — producto creado

El cuerpo de la petición nunca incluye `dateAdded`, `updatedDate`, `addedBy` ni `modifiedBy`: los escribe el servidor al insertar. Lo que sigue es la **respuesta**, no lo que envía el Front.

```json
{
  "id": 110,
  "upcCode": "010433218194",
  "upcDescription": "Bebida energética 500 ml",
  "categoryCode": "BEB",
  "categoryName": "Bebidas",
  "subcategoryCode": "BEB-JUG",
  "subcategoryName": "Jugos y energizantes",
  "dateAdded": "2026-11-27T18:53:00Z",
  "updatedDate": "2026-11-27T18:53:00Z",
  "addedBy": "admin@prueba.local",
  "modifiedBy": "admin@prueba.local"
}
```

`dateAdded` y `updatedDate` los escribe el servidor; `addedBy` y `modifiedBy` son el `username` de la sesión. `categoryCode` y `categoryName` se derivan de la subcategoría, no del cuerpo.

### Errores

| Código | Cuerpo | Cuándo |
|---|---|---|
| `400` | `{ "message": ["El código UPC debe tener 12 dígitos"], "error": "Bad Request", "statusCode": 400 }` | Forma inválida: campo obligatorio ausente, UPC con letras o longitud distinta de 12. Un mensaje por campo inválido |
| `400` | `{ "statusCode": 400, "message": "La subcategoría no pertenece a la categoría indicada", "errorCode": "INVALID_CATEGORY_COMBINATION" }` | La subcategoría no existe o pertenece a otra categoría |
| `409` | `{ "statusCode": 409, "message": "El código UPC ya existe", "errorCode": "UPC_ALREADY_EXISTS" }` | Otro producto ya usa ese `upcCode` |
| `401` | `{ "statusCode": 401, "message": "Credenciales inválidas", "errorCode": "INVALID_CREDENTIALS" }` | Sin cabecera, formato inválido, firma inválida, token vencido |
| `403` | `{ "statusCode": 403, "message": "No autorizado para esta operación", "errorCode": "FORBIDDEN" }` | Token válido de `manager` |
| `500` | `{ "statusCode": 500, "message": "Error interno", "errorCode": "INTERNAL_ERROR" }` | Falla inesperada; el detalle queda sólo en el log del servidor |

## `PUT /products/:id` y `PATCH /products/:id`

Ambos verbos aceptan el mismo cuerpo y ejecutan la misma actualización de los campos editables. `:id` es el identificador interno, no el UPC.

### 200 — producto actualizado

Mismo cuerpo que el `201` de creación, con `updatedDate` y `modifiedBy` refrescados y `dateAdded`/`addedBy` conservados.

### Errores

Los mismos que `POST`, más:

| Código | Cuerpo | Cuándo |
|---|---|---|
| `404` | `{ "statusCode": 404, "message": "Producto no encontrado", "errorCode": "PRODUCT_NOT_FOUND" }` | `:id` inexistente, no numérico, negativo, decimal o vacío |

Un `upcCode` que no cambia respecto del producto editado no es duplicado. Cambiarlo por el de otro producto sí (`409`).

## `DELETE /products/:id`

### 204 — producto eliminado

Sin cuerpo.

### Errores

| Código | Cuerpo | Cuándo |
|---|---|---|
| `404` | `{ "statusCode": 404, "message": "Producto no encontrado", "errorCode": "PRODUCT_NOT_FOUND" }` | `:id` inexistente o inválido |
| `401` / `403` | Igual que en las otras rutas | Sin credencial / rol `manager` |

## Rutas que esta feature no implementa

| Ruta | Estado | Nota |
|---|---|---|
| `GET /products/:id/delete` | No existe → `404` | Un enlace que borra se dispara con sólo abrirlo o precargarlo; el borrado es `DELETE /products/:id`. Postura registrada en `ia/README.md` |
| `POST /load` | No existe → `404` | La carga inicial es la CLI `pnpm run load` |
| CRUD de categorías y subcategorías | No existe → `404` | Fuera de alcance; sólo se leen para poblar el formulario (ver [categories-api.md](./categories-api.md)) |

## Contrato del cliente (Front)

`front/lib/products.ts` agrega tres funciones con el resultado discriminado del proyecto:

```ts
type ProductResult =
  | { ok: true; product: ProductDetail }
  | { ok: false; error: ApiError };

type DeleteProductResult =
  | { ok: true }
  | { ok: false; error: ApiError };
```

- Las tres usan `authorizedFetch`: token adjunto, `401` → `session-expired` con limpieza de sesión, `403` → `forbidden`, `404` → `not-found`.
- `409` se clasifica como `conflict` (código nuevo), no como `server-error`.
- `400` se clasifica como `validation` y conserva los mensajes del servidor en `details`; el formulario los muestra junto al campo cuando puede asociarlos y en la región de error del modal cuando no.
- Un cuerpo que no cumple la forma de `ProductDetail` se trata como `server-error`: el cliente valida campo por campo.

## Verificación ejecutable

```bash
TOKEN=$(curl -s -X POST http://localhost:3001/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}' | jq -r .accessToken)

# Crear (201) — UPC reservado para pruebas
ID=$(curl -s -X POST http://localhost:3001/products \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"990000000017","upcDescription":"Producto de prueba","categoryCode":"BEB","subCategoryCode":"BEB-JUG"}' \
  | jq -r .id)
echo "$ID"

# Duplicado (409)
curl -s -X POST http://localhost:3001/products \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"990000000017","upcDescription":"Otro","categoryCode":"BEB","subCategoryCode":"BEB-JUG"}' | jq -c .

# Combinación incoherente (400)
curl -s -X POST http://localhost:3001/products \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"990000000025","categoryCode":"LIM","subCategoryCode":"BEB-JUG"}' | jq -c .

# Editar (200) por PUT y por PATCH
curl -s -o /dev/null -w 'PUT: %{http_code}\n' -X PUT "http://localhost:3001/products/$ID" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"990000000017","upcDescription":"Actualizado","categoryCode":"BEB","subCategoryCode":"BEB-JUG"}'
curl -s -o /dev/null -w 'PATCH: %{http_code}\n' -X PATCH "http://localhost:3001/products/$ID" \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"990000000017","upcDescription":"Actualizado","categoryCode":"BEB","subCategoryCode":"BEB-JUG"}'

# Borrar (204) y repetir (404)
curl -s -o /dev/null -w 'DELETE: %{http_code}\n' -X DELETE "http://localhost:3001/products/$ID" \
  -H "Authorization: Bearer $TOKEN"
curl -s -o /dev/null -w 'DELETE otra vez: %{http_code}\n' -X DELETE "http://localhost:3001/products/$ID" \
  -H "Authorization: Bearer $TOKEN"

# Un manager no escribe (403)
MTOKEN=$(curl -s -X POST http://localhost:3001/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"manager@prueba.local","password":"Manager123!"}' | jq -r .accessToken)
curl -s -o /dev/null -w 'manager POST: %{http_code}\n' -X POST http://localhost:3001/products \
  -H "Authorization: Bearer $MTOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"990000000033","categoryCode":"BEB","subCategoryCode":"BEB-JUG"}'
```

Los UPC usados por las pruebas empiezan con `9900000000`, igual que en las suites; ningún producto del catálogo real usa ese prefijo.
