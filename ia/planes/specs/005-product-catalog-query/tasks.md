---

description: "Task list for feature 005-product-catalog-query"
---

# Tasks: Consulta del catálogo de productos

**Input**: Design documents from `/ia/planes/specs/005-product-catalog-query/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: la API sí las exige — la constitución (principio V) no admite una tarea cerrada sin verificación ejecutada y `api/` ya tiene runner Vitest con suites unitarias y e2e. En `front/` no hay runner: esas tareas se verifican con el gate estático y los escenarios de `quickstart.md`, igual que en la feature 004.

**Organization**: tareas agrupadas por historia de usuario para que cada una se pueda implementar y verificar sola.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: puede correr en paralelo (archivos distintos, sin dependencias)
- **[Story]**: historia a la que pertenece (US1, US2, US3)
- Rutas exactas en cada descripción, relativas a la raíz del repositorio

## Path Conventions

Repositorio único con dos aplicaciones: `api/` (NestJS 12, puerto 3001) y `front/` (Next.js 16.4, puerto 3000). No hay migración ni dependencias nuevas.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: confirmar el punto de partida y fijar las formas compartidas por las dos historias del API

- [X] T001 Verificar el punto de partida y registrar la evidencia: rama `005-product-catalog-query`, `docker compose ps` con la base `(healthy)`, catálogo cargado (`pnpm run load` desde `api/`), y gate previo verde en `api/` (`pnpm lint`, `pnpm test`, `pnpm test:e2e`, `pnpm build`) y en `front/` (`npm run lint`, `npx tsc --noEmit`, `npm run build`)
- [X] T002 [P] Agregar los tipos de respuesta `ProductListItem` y `ProductDetail` a `api/src/catalog/queries/catalog-query-types.ts`, derivando `ProductDetail` de `ProductListItem` según `data-model.md` → `ProductSummary`, `ProductSummary.id`, `ProductSummary.upcCode`, `ProductSummary.upcDescription`, `ProductSummary.categoryCode`, `ProductSummary.categoryName`, `ProductSummary.subcategoryCode`, `ProductSummary.subcategoryName`, `ProductSummary.dateAdded`, `ProductSummary.updatedDate`, `ProductDetail.addedBy`, `ProductDetail.modifiedBy`
- [X] T003 [P] Agregar `PRODUCT_NOT_FOUND_BODY` (`404`, `Producto no encontrado`, `PRODUCT_NOT_FOUND`) a `api/src/common/error-bodies.ts`, con `HttpStatus.NOT_FOUND` como en las constantes vecinas

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: la capa de consulta que ambas historias del API consumen. Sin ella no hay datos que servir.

**⚠️ CRITICAL**: ninguna historia empieza antes de cerrar esta fase.

- [X] T004 Escribir en `api/test/catalog/catalog-queries.e2e-spec.ts` las pruebas de `listProducts` y `findProductById` contra la base real, y confirmar que fallan antes de implementarlas: listado ordenado por `id` ascendente con una fila por producto, UPC de 12 caracteres como texto (`010433218194` conserva el cero), `upcDescription` nula preservada como `null`, fechas ISO 8601 UTC sin milisegundos, detalle con `addedBy` y `modifiedBy`, e identificador inexistente devolviendo `null`
- [X] T005 Implementar `listProducts(prisma)` y `findProductById(prisma, id)` en `api/src/catalog/queries/catalog-queries.ts` siguiendo `research.md` D3 y D4: `orderBy: { id: 'asc' }`, `include` anidado `subcategory → category`, `toIsoUtc` para ambas fechas, y `findProductById` devolviendo `null` sin lanzar. Respetar `data-model.md` → `ProductSummary.upcCode`, `ProductSummary.upcDescription`, `ProductSummary.dateAdded`, `ProductSummary.updatedDate`, `ProductDetail.addedBy`, `ProductDetail.modifiedBy`
- [X] T006 Correr `pnpm test -- catalog-queries` en `api/` y registrar la evidencia de que T004 pasa en verde

**Checkpoint**: la capa de consulta responde con la forma exacta del contrato; las historias pueden empezar.

---

## Phase 3: User Story 1 - Ver el catálogo completo en una pantalla (Priority: P1) 🎯 MVP

**Goal**: `GET /products` sirviendo el catálogo completo y una pantalla `/products` que lo muestra en una tabla de seis columnas para `admin` y `manager`.

**Independent Test**: con el catálogo cargado, iniciar sesión como `manager`, abrir `/products` y ver una fila por producto con descripción, UPC, categoría, subcategoría y las dos fechas, sin ninguna acción de escritura; por API, `GET /products` con token devuelve tantos elementos como filas válidas e incluye `id` en cada uno.

### Tests for User Story 1 ⚠️

> Escribir primero y confirmar que fallan (no hay ruta todavía).

- [X] T007 [P] [US1] Crear `api/test/products/products.e2e-spec.ts` con la suite del listado: `GET /products` con token de `admin` y de `manager` responde `200` con un arreglo, tantos elementos como productos existan, `id` ascendente, `upcCode` de 12 caracteres con cero inicial preservado, `upcDescription` nula cuando corresponde, fechas ISO 8601 UTC sin milisegundos; sin cabecera responde `401` con `INVALID_CREDENTIALS` y sin filas en el cuerpo
- [X] T008 [P] [US1] Crear `api/test/products/products-service.spec.ts` con la suite unitaria del servicio: arreglo vacío cuando no hay productos, y paso directo del resultado de la consulta sin reordenar ni mutar

### Implementation for User Story 1

- [X] T009 [US1] Implementar `ProductsService.listProducts()` en `api/src/products/products.service.ts`, inyectando `PrismaService` y delegando en `listProducts` de `api/src/catalog/queries/catalog-queries.ts`
- [X] T010 [US1] Crear `api/src/products/products.controller.ts` con `@Get()` en `@Controller('products')` que devuelve `ProductListItem[]`; la ruta queda protegida por la guarda global existente, sin decoradores de rol por ruta
- [X] T011 [US1] Crear `api/src/products/products.module.ts` con controlador y servicio, y registrarlo en los `imports` de `api/src/app.module.ts`
- [X] T012 [P] [US1] Crear `front/lib/products-contract.ts` con `ProductListItem`, `ProductDetail` y la función que estrecha `unknown` a un `ProductListItem`, validando campo por campo según `data-model.md` → `ProductSummary.id`, `ProductSummary.upcCode`, `ProductSummary.upcDescription`, `ProductSummary.categoryName`, `ProductSummary.subcategoryName`, `ProductSummary.dateAdded`, `ProductSummary.updatedDate`; un elemento que no cumple se descarta
- [X] T013 [P] [US1] Crear `front/lib/products.ts` con `fetchProducts()`: `authorizedFetch('/products')`, lectura del cuerpo como `unknown`, validación con el contrato y resultado discriminado `{ ok: true; products } | { ok: false; error }`, siguiendo `contracts/products-api.md` §Contrato del cliente
- [X] T014 [P] [US1] Crear `front/hooks/use-products-list.ts` con los estados `cargando`, `listo`, `vacio` y `error`, la redirección a `/login` ante `session-expired` y `reintentar()`; sin JSX
- [X] T015 [P] [US1] Crear `front/components/products-table.tsx` presentacional: seis columnas (descripción, UPC, categoría, subcategoría, alta, modificación), fechas formateadas con `Intl.DateTimeFormat` en la zona del navegador, enlace `Link` a `/products/{id}` en cada fila y sin ninguna columna de acciones
- [X] T016 [US1] Crear `front/app/products/page.tsx` montando `SessionGuard`, el hook y la tabla con sus estados, y agregar en `front/app/panel/page.tsx` el enlace a `/products`

**Checkpoint**: el listado funciona por API y por pantalla para ambos roles; es el MVP de la historia.

---

## Phase 4: User Story 2 - Ver el detalle de un producto (Priority: P2)

**Goal**: `GET /products/:id` con 404 propio y la pantalla `/products/[id]` con toda la información del producto.

**Independent Test**: abrir el detalle de un producto del listado y ver todos sus campos, incluidos `addedBy` y `modifiedBy`; navegar a `/products/999999` y ver el mensaje de no encontrado con vuelta al listado; por API, `GET /products/1` devuelve el objeto completo y `GET /products/abc`, `/products/1.5`, `/products/-1` y `/products/999999` responden `404 PRODUCT_NOT_FOUND`.

### Tests for User Story 2 ⚠️

> Escribir primero y confirmar que fallan.

- [X] T017 [US2] Extender `api/test/products/products.e2e-spec.ts` con la suite del detalle: `200` con todos los campos del contrato incluidos `addedBy` y `modifiedBy`; `404` con cuerpo `PRODUCT_NOT_FOUND` exacto para identificador inexistente, no numérico, decimal y negativo; `401` sin cabecera; y que el `404` no incluya traza ni detalle interno
- [X] T018 [P] [US2] Extender `api/test/products/products-service.spec.ts`: identificador no numérico rechazado sin consultar la base, fila ausente traducida a `NotFoundException` con `PRODUCT_NOT_FOUND_BODY`, y fila presente devuelta tal cual

### Implementation for User Story 2

- [X] T019 [US2] Implementar `ProductsService.getProduct(id)` en `api/src/products/products.service.ts`: validar entero positivo antes de consultar (si no, `NotFoundException(PRODUCT_NOT_FOUND_BODY)`), llamar a `findProductById` y lanzar la misma excepción cuando devuelve `null`
- [X] T020 [US2] Agregar `@Get(':id')` en `api/src/products/products.controller.ts` delegando en el servicio; el cuerpo del 404 lo construye la constante, y `ContractExceptionFilter` lo deja pasar sin cambios
- [X] T021 [P] [US2] Agregar el código `not-found` con su mensaje `No encontramos ese producto.` en `front/lib/api-error-contract.ts` y el handler `404` en `front/lib/api-errors.ts`, según `research.md` D7
- [X] T022 [P] [US2] Agregar `fetchProduct(id)` a `front/lib/products.ts` reutilizando `authorizedFetch` y el contrato de `products-contract.ts`, devolviendo `{ ok: true; product } | { ok: false; error }`
- [X] T023 [P] [US2] Crear `front/hooks/use-product-detail.ts` con estados `cargando`, `listo`, `no-encontrado`, `error`, redirección a `/login` ante `session-expired` y `reintentar()`
- [X] T024 [P] [US2] Crear `front/components/product-detail.tsx` presentacional: todos los campos, indicación explícita cuando `upcDescription` es `null` (`Sin descripción registrada`), fechas formateadas y enlace de vuelta al listado
- [X] T025 [US2] Crear `front/app/products/[id]/page.tsx` montando `SessionGuard`, el hook y el detalle, con el estado de no encontrado y el enlace de vuelta

**Checkpoint**: listado y detalle funcionan juntos; cada uno sigue siendo verificable solo.

---

## Phase 5: User Story 3 - Consultar sin poder modificar (Priority: P3)

**Goal**: dejar demostrado y documentado que la pantalla no ofrece escritura y que la autoridad es del servidor, con la salvedad del 403 diferido a HU-02.

**Independent Test**: como `manager`, revisar `/products` y `/products/{id}` y no encontrar ningún control de crear, editar ni eliminar; correr `pnpm test:e2e -- auth/permissions` y ver la guarda por método en verde; leer la salvedad del 403 en `README.md` e `ia/README.md`.

### Implementation for User Story 3

- [X] T026 [US3] Revisar `front/components/products-table.tsx`, `front/components/product-detail.tsx` y ambas páginas, y confirmar por inspección que no existe ningún control de escritura ni llamada a un método distinto de `GET`; registrar la evidencia en `ia/planes/specs/005-product-catalog-query/tasks.md`
- [X] T027 [US3] Correr `pnpm test:e2e -- auth/permissions` en `api/` sobre `api/test/auth/permissions.e2e-spec.ts` y confirmar que la guarda por método sigue en verde para `admin` (`200` en ruta de sondeo), `manager` (`403 FORBIDDEN`) y sin sesión (`401`), sin modificar la guarda
- [X] T028 [US3] Documentar la salvedad del criterio 4 en `ia/planes/specs/005-product-catalog-query/contracts/products-api.md` §Rutas fuera de esta feature (ya redactada) y replicarla en `README.md` e `ia/README.md`
- [ ] T029 [US3] Correr los escenarios D, E, F y G de `quickstart.md` en el navegador y registrar el resultado observado en `ia/planes/specs/005-product-catalog-query/tasks.md`

**Checkpoint**: la historia queda demostrada en la interfaz, en la API y en la documentación.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: documentación y correcciones que cruzan historias

- [X] T030 [P] Agregar a `README.md` la sección de la pantalla de productos: cómo llegar, qué muestra el listado y el detalle, y la nota del 403 diferido según `research.md` D9
- [X] T031 [P] Agregar a `ia/README.md` la fila de la feature 005 con las decisiones de `research.md` (forma del listado, orden, 404 unificado, `not-found` en el Front)
- [X] T032 [P] Corregir en `front/hooks/use-session-summary.ts` el texto `WRITE_NOTICE`, que hoy atribuye las rutas de escritura a HU-04 cuando pertenecen a HU-02
- [X] T033 Correr el gate completo: `api/` (`pnpm lint`, `pnpm test`, `pnpm test:e2e`, `pnpm build`) y `front/` (`npm run lint`, `npx tsc --noEmit`, `npm run build`), y registrar el resultado
- [X] T034 Correr los escenarios A, B y C de `quickstart.md` con `curl` y comparar la salida con `contracts/products-api.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sin dependencias
- **Foundational (Phase 2)**: depende de T002; bloquea las dos historias del API
- **US1 (Phase 3)**: depende de Foundational; no depende de otras historias
- **US2 (Phase 4)**: depende de Foundational y de la estructura de módulo, controlador y servicio que crea US1 (T009–T011)
- **US3 (Phase 5)**: depende de US1 y US2, porque verifica las pantallas que esas historias crean
- **Polish (Phase 6)**: depende de las historias entregadas

### Within Each User Story

- Las pruebas se escriben y se ven fallar antes de implementar
- La consulta antes del servicio, el servicio antes del controlador
- En el Front, el contrato antes de la función, la función antes del hook, el hook antes de la pantalla
- Cada historia termina cuando su prueba independiente pasa

### Parallel Opportunities

- T002 y T003 son independientes entre sí
- T007 y T008 son independientes entre sí
- T012, T013, T014 y T015 son independientes entre sí (contrato, función, hook y componente en archivos distintos)
- T017 y T018 son independientes entre sí
- T021, T022, T023 y T024 son independientes entre sí
- T030, T031 y T032 son independientes entre sí

---

## Parallel Example: User Story 1

```bash
# Archivos distintos, sin dependencia entre ellos:
Task: "Crear front/lib/products-contract.ts"
Task: "Crear front/hooks/use-products-list.ts"
Task: "Crear front/components/products-table.tsx"
Task: "Crear api/test/products/products.e2e-spec.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Cerrar Setup y Foundational
2. Implementar US1 y validar el listado por API y en pantalla como `manager`
3. **PARAR y VALIDAR**: `quickstart.md` escenario D
4. Ese es el entregable mínimo de HU-04

### Incremental Delivery

1. Foundational → la consulta responde con la forma del contrato
2. US1 → listado navegable (MVP)
3. US2 → detalle con 404 propio
4. US3 → demostración de sólo lectura y salvedad documentada
5. Cada incremento deja el gate en verde y no rompe el anterior

---

## Notes

- `[P]` = archivos distintos, sin dependencias pendientes
- La etiqueta `[Story]` mantiene la trazabilidad con `spec.md`
- Ningún endpoint de escritura se crea en esta feature: las rutas `POST`, `PUT`, `PATCH` y `DELETE` de `/products` son de HU-02
- Sin migración y sin dependencias nuevas; si aparece la tentación de agregar una, el plan está mal, no la tarea
- Commits convencionales por unidad de trabajo; nunca mezclar el refactor del Front con la superficie del API en el mismo commit

## Evidencia de la implementación

Registrada el 2026-11-27, sobre la rama `005-product-catalog-query`.

| Tarea | Evidencia observada |
|---|---|
| T001 | `docker compose ps` → `prueba-upc-db Up (healthy)`; catálogo en 5 categorías, 17 subcategorías y 109 productos; gates previos verdes en ambas apps |
| T002, T003 | `ProductListItem` y `ProductDetail` en `catalog-query-types.ts`; `PRODUCT_NOT_FOUND_BODY` en `error-bodies.ts` |
| T004 | Las 6 pruebas nuevas de `catalog-queries.e2e-spec.ts` fallaron antes de implementar: `listProducts` y `findProductById` no existían |
| T005, T006 | `pnpm test:e2e -- catalog-queries` → 53 pruebas en verde. Se usó `test:e2e` y no `test` porque el archivo es `*.e2e-spec.ts` (el runner unitario los excluye) |
| T007, T008 | 9 pruebas HTTP del listado y 11 unitarias del servicio escritas y fallando antes de implementar (rutas inexistentes → 404) |
| T009–T011 | `products.service.ts`, `products.controller.ts`, `products.module.ts` y registro en `app.module.ts`; `pnpm test:e2e -- products` → 70 pruebas en verde |
| T012–T016 | `products-contract.ts`, `products.ts`, ambos hooks, `products-table.tsx`, `app/products/page.tsx` y el enlace desde `/panel`; gate del Front en verde con `/products` prerenderizada |
| T017, T018 | Suite del detalle (200 con once campos, 404 exacto para cuatro identificadores, 401, sin detalle interno) y unitarias de `getProduct` (siete identificadores rechazados sin consultar la base) |
| T019, T020 | `ProductsService.getProduct` valida entero positivo antes de consultar; `@Get(':id')` en el controlador |
| T021–T025 | Código `not-found`, handler 404, `fetchProduct`, `use-product-detail`, `product-detail.tsx` y `app/products/[id]/page.tsx` (Partial Prerender) |
| T026 | Inspección con `grep` sobre las dos páginas, los tres componentes, los dos hooks y `lib/products.ts`: ninguna llamada con método distinto de `GET`, ningún `<button>` salvo «Reintentar», ningún `<form>` |
| T027 | `pnpm test:e2e` completo → 70 pruebas en verde; `api/test/auth/permissions.e2e-spec.ts` (admin 200, manager 403 `FORBIDDEN`, sin sesión 401) sin cambios en la guarda |
| T028 | Salvedad del criterio 4 en `contracts/products-api.md`, `README.md` («HU-04: criterio verificado y criterio diferido») e `ia/README.md` |
| T029 | **Pendiente**: no hay navegador ni runner E2E en el entorno del agente. Los escenarios D–G de `quickstart.md` quedan para verificación manual, igual que el flujo de `localStorage` de la feature 004 |
| T030, T031 | Sección de las pantallas de productos y nota del 403 diferido en `README.md`; bloque de decisiones de la feature 005 en `ia/README.md` |
| T032 | `WRITE_NOTICE` y el texto de `/panel` ahora atribuyen las rutas de escritura a HU-02 |
| T033 | `api/`: `pnpm lint` limpio, 44 unitarias, 70 e2e, `pnpm build` correcto. `front/`: `npm run lint` limpio, `npx tsc --noEmit` correcto, `npm run build` correcto con `/`, `/_not-found`, `/login`, `/panel`, `/products` y `/products/[id]` (Partial Prerender) |
| T034 | Con la API en 3001 y credencial de `manager`: listado `200` con 109 elementos, `id` ascendente, UPC de 12 caracteres con `010433218194` presente, una descripción nula, fechas UTC; detalle `200` con once campos; `999999`, `abc`, `1.5` y `-1` → `404 PRODUCT_NOT_FOUND`; sin token y con token inválido → `401 INVALID_CREDENTIALS`. Como documenta el escenario H, `POST /products` con rol `manager` responde `404` mientras HU-02 no registre la ruta |

Nota de entorno: `api/.env` faltaba al comenzar la fase; se recreó con `cp .env.example .env` (paso documentado en `README.md`) para poder correr las suites.
