# Quickstart: validar la consulta del catálogo de productos

**Feature**: `005-product-catalog-query`

Guía de validación, no de implementación: cada escenario dice qué hacer, qué observar y qué lo invalida. El detalle de campos y códigos está en [contracts/products-api.md](./contracts/products-api.md) y en [data-model.md](./data-model.md).

## Prerrequisitos

```bash
# 1. Base de datos levantada y sana
docker compose up -d && docker compose ps      # db debe estar (healthy)

# 2. API con el catálogo cargado
cd api && pnpm install
pnpm run load                                  # idempotente; imprime conteos
pnpm start:dev                                 # http://localhost:3001

# 3. Front
cd front && npm install && npm run dev         # http://localhost:3000
```

Credenciales de prueba (seed de la feature 003): `admin` / `admin` y `manager` / `manager` — las exactas están en `README.md` y en `api/.env.example`.

## Escenario A — Listado por API con rol manager

```bash
TOKEN=$(curl -s -X POST http://localhost:3001/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"manager","password":"<password>"}' | jq -r .accessToken)

curl -s -H "Authorization: Bearer $TOKEN" http://localhost:3001/products | jq 'length, .[0]'
```

**Esperado**: `109`, las filas válidas que deja la carga inicial de `data/products.csv` (120 filas leídas, 9 rechazadas y 2 duplicadas; ver `README.md`), y un primer elemento con `id`, `upcCode` de 12 caracteres, descripción, códigos y nombres de categoría y subcategoría, y dos fechas ISO en UTC.

**Invalida el escenario**: algún UPC perdió el cero inicial, hay `null` en los nombres de categoría o el orden no es por `id` ascendente.

## Escenario B — Detalle por API

```bash
curl -s -H "Authorization: Bearer $TOKEN" http://localhost:3001/products/1 | jq
curl -s -o /dev/null -w 'inexistente: %{http_code}\n' -H "Authorization: Bearer $TOKEN" http://localhost:3001/products/999999
curl -s -o /dev/null -w 'no numerico: %{http_code}\n' -H "Authorization: Bearer $TOKEN" http://localhost:3001/products/abc
curl -s -o /dev/null -w 'negativo:   %{http_code}\n' -H "Authorization: Bearer $TOKEN" http://localhost:3001/products/-1
```

**Esperado**: `200` con todos los campos del producto, incluidos `addedBy` y `modifiedBy`; y `404` con `{ "message": "Producto no encontrado", "errorCode": "PRODUCT_NOT_FOUND" }` en los tres casos restantes.

## Escenario C — Sin credencial

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3001/products
curl -s -H 'Authorization: Bearer no-es-un-jwt' http://localhost:3001/products | jq -c .
```

**Esperado**: `401` en ambos, con `{ "statusCode": 401, "message": "Credenciales inválidas", "errorCode": "INVALID_CREDENTIALS" }`. Ninguna fila del catálogo en el cuerpo.

## Escenario D — Pantalla de listado como manager

1. Abrir `http://localhost:3000/login`, ingresar como `manager`.
2. Ir a **Productos** desde el panel.

**Esperado**: tabla con las seis columnas pedidas por la historia (descripción, UPC, categoría, subcategoría, fecha de alta, fecha de modificación), una fila por producto, enlace al detalle en cada fila. **Ningún** botón, enlace o menú de crear, editar o eliminar.

**Invalida el escenario**: aparece cualquier acción de escritura, o la tabla muestra otro orden que el de la API.

## Escenario E — Detalle como manager

Abrir el enlace de una fila.

**Esperado**: todos los campos del producto, incluidos `addedBy` y `modifiedBy`, y un enlace de vuelta al listado. Un producto sin descripción lo dice de forma explícita, no deja la celda vacía.

## Escenario F — Identificador inexistente en la pantalla

Navegar a `http://localhost:3000/products/999999`.

**Esperado**: mensaje "No encontramos ese producto." y un enlace de vuelta al listado. **No** un mensaje de error del servidor, y no una pantalla en blanco.

## Escenario G — Sesión vencida

1. Con la app abierta, borrar la entrada `prueba-upc.session` de `localStorage`.
2. Recargar sobre `/products`.

**Esperado**: redirección a `/login` con `?next=%2Fproducts`; al autenticarse se vuelve al listado.

## Escenario H — Escritura forzada (estado conocido)

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST http://localhost:3001/products \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{}'
```

**Esperado hoy**: `404`, porque las rutas de escritura son de HU-02 y todavía no existen. La guarda que devolverá `403` ya está probada por la feature 003 sobre una ruta de sondeo. Este escenario documenta el estado real, no el deseado; deja de aplicar cuando HU-02 se implemente.

## Gate de calidad

```bash
# API
cd api && pnpm lint && pnpm test && pnpm test:e2e && pnpm build

# Front
cd front && npm run lint && npx tsc --noEmit && npm run build
```

**Esperado**: sin errores ni advertencias nuevas; las suites HTTP requieren la base levantada y el catálogo cargado.

## Documentación a actualizar al cerrar

- `README.md`: sección de la pantalla de productos y la salvedad del `403` diferido.
- `ia/README.md`: fila de la feature 005 con las decisiones de [research.md](./research.md).
