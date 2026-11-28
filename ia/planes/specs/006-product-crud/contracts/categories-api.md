# Contrato: API de lectura de categorías

**Feature**: `006-product-crud` | **Date**: 2026-11-27

Base: `http://localhost:3001`. Autenticación: `Authorization: Bearer <accessToken>`. Ambas rutas son `GET`, así que la guarda por método las permite a `admin` y `manager`. Son catálogos de sólo lectura para poblar los desplegables del formulario; administrarlos queda fuera de alcance (lo dice el enunciado) y no existen rutas de escritura para estas entidades.

## `GET /categories`

Devuelve todas las categorías ordenadas por código ascendente.

### 200 — respuesta

```json
[
  { "code": "BEB", "name": "Bebidas", "subcategoryCount": 4 },
  { "code": "LIM", "name": "Limpieza", "subcategoryCount": 3 }
]
```

- Arreglo plano, sin envoltorio `{ data }`.
- `subcategoryCount` cuenta las subcategorías de la categoría; el formulario no lo necesita hoy, pero sale de la misma consulta y permite distinguir una categoría sin subcategorías.
- Catálogo vacío → `[]` con `200`.

## `GET /categories/:categoryCode/subcategories`

Devuelve las subcategorías de una categoría, ordenadas por código ascendente. `:categoryCode` se normaliza (recorte y mayúsculas) antes de consultar.

### 200 — respuesta

```json
[
  { "code": "BEB-JUG", "name": "Jugos y energizantes", "categoryCode": "BEB" },
  { "code": "BEB-AGU", "name": "Aguas", "categoryCode": "BEB" }
]
```

### Código desconocido

`200` con `[]`. No es `404`: la ruta es un filtro para un desplegable, y un código que no existe produce una lista vacía, no un recurso ausente. El formulario nunca consulta con una categoría que no venga de `GET /categories`.

## Errores comunes

| Código | Cuerpo | Cuándo |
|---|---|---|
| `401` | `{ "statusCode": 401, "message": "Credenciales inválidas", "errorCode": "INVALID_CREDENTIALS" }` | Sin cabecera, formato inválido, firma inválida, token vencido |
| `500` | `{ "statusCode": 500, "message": "Error interno", "errorCode": "INTERNAL_ERROR" }` | Falla inesperada; el detalle no se filtra |

## Contrato del cliente (Front)

`front/lib/categories.ts` expone dos funciones con el resultado discriminado del proyecto:

```ts
type CategoriesResult =
  | { ok: true; categories: CategorySummary[] }
  | { ok: false; error: ApiError };

type SubcategoriesResult =
  | { ok: true; subcategories: SubcategorySummary[] }
  | { ok: false; error: ApiError };
```

- Ambas usan `authorizedFetch` y heredan token, `401` → `session-expired`, `403` → `forbidden`, `5xx` → `server-error` y `offline`.
- Los cuerpos se validan campo por campo con guardas (`unknown` en el límite); una forma inesperada se trata como `server-error`.
- El formulario carga las categorías al abrirse y las subcategorías al elegir una categoría; si la carga de subcategorías falla, el desplegable queda deshabilitado con su mensaje y no se puede enviar.

## Verificación ejecutable

```bash
TOKEN=$(curl -s -X POST http://localhost:3001/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"manager@prueba.local","password":"Manager123!"}' | jq -r .accessToken)

curl -s -H "Authorization: Bearer $TOKEN" http://localhost:3001/categories | jq 'length, .[0]'
curl -s -H "Authorization: Bearer $TOKEN" \
  http://localhost:3001/categories/BEB/subcategories | jq 'length, .[0]'
curl -s -H "Authorization: Bearer $TOKEN" \
  http://localhost:3001/categories/beb/subcategories | jq 'length'
curl -s -H "Authorization: Bearer $TOKEN" \
  http://localhost:3001/categories/NO-EXISTE/subcategories | jq -c .
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3001/categories
```

**Esperado**: lista de categorías con `code`, `name` y `subcategoryCount`; subcategorías de `BEB`; el mismo resultado con el código en minúsculas; `[]` para el código desconocido; `401` sin credencial.
