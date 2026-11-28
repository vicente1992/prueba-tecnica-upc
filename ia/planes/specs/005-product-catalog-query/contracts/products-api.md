# Contrato: API de consulta de productos

**Feature**: `005-product-catalog-query` | **Date**: 2026-11-27

Base: `http://localhost:3001`. Autenticación: `Authorization: Bearer <accessToken>` en ambas rutas. El contrato hereda de `ia/planes/specs/003-user-auth/contracts/authorization.md`: `GET` está permitido a `admin` y `manager`; sin credencial utilizable la respuesta es `401` con `INVALID_CREDENTIALS`.

## `GET /products`

Devuelve el catálogo completo, sin paginación ni filtros, ordenado por `id` ascendente.

### 200 — respuesta

```json
[
  {
    "id": 1,
    "upcCode": "010433218194",
    "upcDescription": "Bebida energética 500 ml",
    "categoryCode": "BEB",
    "categoryName": "Bebidas",
    "subcategoryCode": "BEB-JUG",
    "subcategoryName": "Jugos y energizantes",
    "dateAdded": "2026-02-28T00:00:00Z",
    "updatedDate": "2026-02-28T00:00:00Z"
  }
]
```

- Arreglo plano, sin envoltorio `{ data }`.
- `upcCode` es texto de 12 dígitos; nunca un número (perdería el cero inicial).
- `upcDescription` puede ser `null`; el campo se envía siempre.
- Catálogo vacío → `[]` con `200`, no `204`.
- Fechas ISO 8601 en UTC sin milisegundos.

### Errores

| Código | Cuerpo | Cuándo |
|---|---|---|
| `401` | `{ "statusCode": 401, "message": "Credenciales inválidas", "errorCode": "INVALID_CREDENTIALS" }` | Sin cabecera, formato inválido, firma inválida, token vencido, usuario eliminado |
| `500` | `{ "statusCode": 500, "message": "Error interno", "errorCode": "INTERNAL_ERROR" }` | Falla inesperada; el detalle interno no se filtra |

## `GET /products/:id`

Devuelve un producto por su identificador interno. `id` es el `id` numérico de la tabla, no el UPC.

### 200 — respuesta

```json
{
  "id": 1,
  "upcCode": "010433218194",
  "upcDescription": "Bebida energética 500 ml",
  "categoryCode": "BEB",
  "categoryName": "Bebidas",
  "subcategoryCode": "BEB-JUG",
  "subcategoryName": "Jugos y energizantes",
  "dateAdded": "2026-02-28T00:00:00Z",
  "updatedDate": "2026-02-28T00:00:00Z",
  "addedBy": "carga-inicial",
  "modifiedBy": "carga-inicial"
}
```

Objeto plano, sin envoltorio. Mismos tipos que el listado más `addedBy` y `modifiedBy`.

### 404 — producto inexistente o identificador inválido

```json
{ "statusCode": 404, "message": "Producto no encontrado", "errorCode": "PRODUCT_NOT_FOUND" }
```

Aplica a: `id` inexistente, `id` no numérico (`abc`), `id` con decimales (`1.5`), `id` negativo (`-1`), `id` vacío. La respuesta no distingue entre esos casos: todos son "esa ruta no identifica un producto". No se incluye ningún detalle interno.

### 401

Igual que en el listado.

## Rutas fuera de esta feature

| Ruta | Estado hoy | Nota |
|---|---|---|
| `POST /products` | No existe → `404` | HU-02. `manager` recibirá `403` cuando exista, por la guarda por método |
| `PUT` / `PATCH /products/:id` | No existe → `404` | Ídem |
| `DELETE /products/:id` | No existe → `404` | Ídem |
| `GET /products/:id/delete` | No existe y **no se implementará** → `404` | Un enlace que borra se dispara con sólo abrirlo |
| `GET /categories`, `GET /categories/:code/subcategories` | No existen → `404` | El nombre de categoría y subcategoría viaja embebido en el producto; los endpoints sueltos pertenecen a HU-02 |

Sobre el criterio 4 de HU-04 ("un manager que intente crear/editar/eliminar directo en el API recibe 403"): la guarda que lo garantiza está implementada y probada desde la feature 003 (`api/src/authorization/write-access.guard.ts`, prueba con ruta de sondeo en `api/test/auth/permissions.e2e-spec.ts`). Como las rutas de escritura todavía no existen, hoy la respuesta es `404` y no `403`; el `403` se observa en cuanto HU-02 las registre, sin cambiar la guarda. Queda documentado en README e `ia/README.md`.

## Contrato del cliente (Front)

`front/lib/products.ts` expone dos funciones que devuelven el resultado discriminado del proyecto:

```ts
type ProductsResult =
  | { ok: true; products: ProductSummary[] }
  | { ok: false; error: ApiError };

type ProductResult =
  | { ok: true; product: ProductDetail }
  | { ok: false; error: ApiError };
```

- Ambas usan `authorizedFetch` y por lo tanto heredan: token adjunto, `401` → `session-expired` con limpieza de sesión, `5xx` → `server-error`, sin conexión → `offline`.
- `404` se clasifica como `not-found` (código nuevo del contrato de errores), no como `server-error`.
- Un cuerpo que no cumple la forma esperada se trata como `server-error`: el cliente no confía en el servidor, valida campo por campo.

## Verificación ejecutable

```bash
TOKEN=$(curl -s -X POST http://localhost:3001/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"manager","password":"Manager123!"}' | jq -r .accessToken)

curl -s -H "Authorization: Bearer $TOKEN" http://localhost:3001/products | jq 'length'
curl -s -H "Authorization: Bearer $TOKEN" http://localhost:3001/products/1 | jq
curl -s -o /dev/null -w '%{http_code}\n' -H "Authorization: Bearer $TOKEN" http://localhost:3001/products/999999
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3001/products
```
