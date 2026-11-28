# Research: Consulta del catálogo de productos

**Feature**: `005-product-catalog-query` | **Date**: 2026-11-27

## Contexto de partida

Tres piezas ya existen y condicionan las decisiones:

1. `api/src/catalog/queries/catalog-queries.ts` tiene `listCategories`, `listSubcategories` y `listProductsBySubcategory`, con un helper `toIsoUtc` que recorta milisegundos y `normalizeCode` para códigos. Está probado en `api/test/catalog/catalog-queries.e2e-spec.ts`.
2. `api/src/authorization/write-access.guard.ts` ya resuelve el permiso por método HTTP: `GET`, `HEAD` y `OPTIONS` pasan; el resto exige `admin`. Está probado con una ruta de prueba.
3. `front/lib/api-client.ts` expone `authorizedFetch(path, init)` que adjunta `Authorization: Bearer`, limpia la sesión ante 401 y clasifica el resto con `classifyResponse`.

## Decisiones

### D1 — La consulta vive en `catalog/queries`; la superficie HTTP en `products/`

**Decision**: agregar `listProducts()` y `findProductById()` a `api/src/catalog/queries/catalog-queries.ts` (con sus tipos en `catalog-query-types.ts`), y crear `api/src/products/` con controlador, servicio y módulo.

**Rationale**: el proyecto ya separa "cómo se consulta el catálogo" de "quién lo expone". `catalog/queries` tiene las formas de lectura y una suite que las ejercita contra la base real; duplicarlas dentro de `products/` crearía dos maneras de leer la misma tabla. El servicio HTTP queda delgado: valida el identificador, llama a la consulta y traduce "sin resultado" a la excepción del contrato.

**Alternatives considered**:
- Todo dentro de `products/` con Prisma directo: más archivos nuevos, y las otras consultas del catálogo quedarían con otra forma de hacer lo mismo.
- Un repositorio por entidad: capa nueva sin problema que resolver; Prisma ya es el repositorio.

### D2 — El listado responde un arreglo plano, sin envoltorio

**Decision**: `GET /products` devuelve `ProductSummary[]`; `GET /products/:id` devuelve un objeto `ProductDetail`.

**Rationale**: el único endpoint existente (`POST /auth/login`) responde el objeto directo, sin `{ data: … }`. Un envoltorio obliga a cada consumidor a abrir una caja que no protege nada y agrega una decisión de contrato que el enunciado no pide.

**Alternatives considered**:
- `{ data, total }`: el total sólo sirve si hay paginación, y no la hay.
- Envoltorio por consistencia futura: se puede agregar después sin romper a nadie, porque nadie depende hoy de la forma.

### D3 — El listado incluye `id`, aunque la pantalla no lo muestre

**Decision**: cada elemento del listado trae `id`, `upcCode`, `upcDescription`, `categoryCode`, `categoryName`, `subcategoryCode`, `subcategoryName`, `dateAdded` y `updatedDate`. El detalle agrega `addedBy` y `modifiedBy`.

**Rationale**: sin `id` la tabla no puede enlazar a `/products/:id`. Los códigos de categoría y subcategoría en el listado cuestan cero (vienen del mismo `include`) y hacen el listado útil para diagnosticar sin abrir el detalle. `addedBy` y `modifiedBy` sólo se piden en el detalle ("toda su información"), así que no engordan 120 filas.

**Alternatives considered**:
- Enlazar por UPC: obligaría a que la ruta de detalle acepte dos identificadores distintos.
- Devolver todo en el listado: 120 filas con dos campos que la tabla no usa.

### D4 — Orden por `id` ascendente

**Decision**: `orderBy: { id: 'asc' }`.

**Rationale**: es el orden de carga y el único que no se reordena cuando se edita un producto. Ordenar por UPC pondría primero `010433218194` (correcto) pero mezclaría el catálogo sin que nadie lo pidiera; ordenar por fecha de alta deja el resultado a merced de una edición.

**Alternatives considered**:
- UPC ascendente: cambia el orden percibido para 120 filas ya cargadas.
- Fecha de alta descendente: útil para "lo último cargado", que no es lo que pide la historia.

### D5 — Identificador inexistente, no numérico o fuera de rango: 404 con cuerpo propio

**Decision**: cuerpo `{ "statusCode": 404, "message": "Producto no encontrado", "errorCode": "PRODUCT_NOT_FOUND" }`, construido con `NotFoundException` y una constante nueva en `api/src/common/error-bodies.ts`.

**Rationale**: un `id` no numérico no es un dato de negocio que el usuario pueda corregir en un formulario; es una ruta que no identifica nada. Unificar en 404 evita que la respuesta distinga "no existe" de "formato inválido" y mantiene la superficie mínima. `ContractExceptionFilter` ya deja pasar el cuerpo de cualquier `HttpException` que no sea 401 ni 403, así que no hay que tocar el filtro.

**Alternatives considered**:
- 400 con `ParseIntPipe`: agrega un segundo código de error para el mismo callejón sin salida.
- 204 sin cuerpo: el Front no podría distinguir "no encontrado" de "vacío".

### D6 — Fechas ISO 8601 UTC sin milisegundos, formateadas en el navegador

**Decision**: la API reutiliza `toIsoUtc` (`2026-11-27T18:53:00Z`); el Front formatea con `Intl.DateTimeFormat` en la zona del navegador.

**Rationale**: el principio IV de la constitución exige UTC e ISO 8601 en el transporte; el formato legible es una decisión de presentación y no debe congelarse en el servidor. Como la tabla se pinta en el cliente (la sesión vive en `localStorage`), no hay riesgo de desajuste de hidratación por zona horaria.

**Alternatives considered**:
- Enviar la fecha ya formateada: mezcla presentación con contrato y la vuelve intesteable sin el navegador.

### D7 — El Front necesita el código de error `not-found`

**Decision**: agregar `'not-found'` a `ApiErrorCode`, su mensaje (`No encontramos ese producto.`) y un handler `404` en `classifyResponse`. Ambos archivos ya están separados (`api-error-contract.ts` y `api-errors.ts`).

**Rationale**: hoy `classifyResponse` devuelve `null` para 404 y `authorizedFetch` cae en `apiError('server-error')`, que dice "El servidor no pudo completar la operación" cuando el servidor respondió perfectamente que el producto no existe. El `Record<ApiErrorCode, string>` obliga a darle mensaje por tipo, así que el cambio es exhaustivo por construcción.

**Alternatives considered**:
- Reusar `validation`: acusaría al usuario de un dato que no envió.
- Dejar `server-error`: mensaje incorrecto en el único caso que esta historia agrega.

### D8 — Dos hooks y dos pantallas; ninguna escritura

**Decision**: `use-products-list.ts` (carga, estados `cargando`/`error`/`vacio`/`listo`) y `use-product-detail.ts` (carga, 404, reintento). Componentes `products-table.tsx`, `product-detail.tsx` y `products-error.tsx` puramente presentacionales. Ambas rutas envueltas por `SessionGuard`.

**Rationale**: cumple la regla del proyecto (nada de lógica grande en componentes) y reutiliza el guard que ya resuelve sesión, redirección y suscripción. No se agrega columna de acciones: en esta historia no existe ninguna, y cuando HU-02 las cree la tabla las recibirá como render prop o children, con la condición de rol en un solo lugar.

**Alternatives considered**:
- Un solo hook con `id` opcional: dos ciclos de vida distintos en una función con ramas.
- Server Components con `fetch`: la sesión vive en `localStorage`, que el servidor no puede leer; obligaría a mover el token a cookie, que es otra historia.

### D9 — La guarda no se toca; el 403 se documenta

**Decision**: no se modifica `WriteAccessGuard` ni se registran rutas de escritura. `contracts/products-api.md` deja escrito que el 403 de HU-04 criterio 4 se observa cuando existan `POST/PUT/PATCH/DELETE` (HU-02).

**Rationale**: crear rutas de escritura vacías sólo para que devuelvan 403 ensuciaría el contrato con endpoints que no hacen nada y obligaría a HU-02 a reemplazarlas. La guarda ya está probada por método y su comportamiento no depende de la ruta.

**Alternatives considered**:
- Stubs `POST /products` que respondan 501 al admin: introduce un código de estado que el enunciado no menciona y una ruta a medio construir.

## Resumen de riesgos

| Riesgo | Mitigación |
|---|---|
| El evaluador prueba un `POST /products` como `manager` y ve 404 | Queda explícito en README, `ia/README.md` y el contrato; la historia de escritura es la siguiente y hereda la guarda sin cambios |
| El listado completo se vuelve lento si el catálogo crece | Una sola consulta con `include`; el techo conocido son 120 filas. Si crece, se agrega paginación como cambio de contrato explícito |
| El Front no tiene pruebas automáticas | `quickstart.md` con escenarios reproducibles y el gate estático; misma limitación ya declarada en la feature 004 |
