---

description: "Task list for feature implementation"
---

# Tasks: Carga inicial del catálogo (HU-01)

**Input**: Design documents from `/ia/planes/specs/002-catalog-initial-load/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/load-cli.md, contracts/catalog-queries.md

**Tests**: Sí. El plan y el Principio V de la constitución exigen pruebas ejecutables con comando documentado (HU-E1), por eso cada historia trae sus propias pruebas.

**Organization**: Tareas agrupadas por historia de usuario para que cada una sea implementable y verificable por separado.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Puede ejecutarse en paralelo (archivos distintos, sin dependencias pendientes)
- **[Story]**: Historia a la que pertenece (US1, US2, US3, US4)
- Rutas de archivo exactas en cada tarea

## Path Conventions

- Repositorio raíz: `/Users/mac/Developer/personal/prueba-tecnica-upc`
- Código de la API bajo `api/src/`, pruebas bajo `api/test/`
- Comandos de la API se ejecutan desde `api/` con `pnpm`
- El CLI de carga **no arranca Nest** (`tsx` + Prisma directo): mantiene las unitarias libres de `@nestjs/*`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Dependencias y scripts que el resto de las tareas consume.

- [X] T001 Agregar la dependencia `csv-parse` en `api/package.json` con `pnpm add csv-parse` y ejecutar `pnpm install`
- [X] T002 Agregar el script `"load": "tsx src/load/cli.ts"` en `api/package.json` (nunca llamarlo `import`: `pnpm import` es un comando nativo de pnpm)
- [X] T003 [P] Documentar la variable opcional `CATALOG_CSV_PATH` en `api/.env.example` con la ruta por defecto `../data/productos.csv`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Lectura, normalización y contratos de resultado. Ninguna historia puede empezar sin esto.

**⚠️ CRITICAL**: Completar esta fase antes de cualquier historia de usuario.

- [X] T004 Definir los códigos de rechazo y los tipos del resumen (`LoadSummary`, `RowRejection`, `CatalogCounts`) en `api/src/catalog/load/load-summary.ts` según `contracts/load-cli.md`
- [X] T005 [P] Implementar la lectura del archivo con `csv-parse` síncrono en `api/src/catalog/csv/catalog-csv.ts`: columnas esperadas, `relax_quotes: false`, la cabecera es la línea 1 y los datos empiezan en la 2, preservar `raw` como objeto (9 campos) o arreglo posicional (longitud ≠ 9)
- [X] T006 [P] Implementar la normalización y validación de una fila en `api/src/catalog/csv/normalize-row.ts` respetando el orden del ciclo de vida de `data-model.md`: estructura (exactamente 9 campos), `products.upc_code` (`trim` + `^\d{12}$`), `categories.code`, `subcategories.code`, fechas, y membresía `subcategories.category_code` derivada del primer par válido del archivo; `products.upc_description`, `products.added_by` y `products.modified_by` se aceptan vacíos según `data-model.md`
- [X] T007 [P] Escribir la prueba unitaria de normalización en `api/test/catalog/normalize-row.spec.ts` cubriendo cero inicial, letra O, notación científica, espacios, minúsculas, fila 112 (`subcategoria_no_pertenece`), fila 118 (`estructura_invalida`) y fechas `2026-02-30` / no ISO
- [X] T008 [P] Escribir la prueba unitaria del lector en `api/test/catalog/catalog-csv.spec.ts` cubriendo comas entre comillas, comillas escapadas, 120 filas de datos y la línea de origen de cada fila

**Checkpoint**: Lectura y validación puras verificadas. Las historias pueden empezar.

---

## Phase 3: User Story 1 - Poblar el catálogo desde el archivo oficial (Priority: P1) 🎯 MVP

**Goal**: Una ejecución deja las 120 filas contabilizadas en `import_rows` y el catálogo limpio con categorías, subcategorías y productos.

**Independent Test**: Sobre una base vacía, `pnpm run load` termina con 120 filas registradas (109 `loaded`, 9 `rejected`, 2 `duplicate`), 5 categorías, 17 subcategorías y 109 productos.

### Tests for User Story 1

- [X] T009 [US1] Escribir la prueba e2e de la carga en `api/test/catalog/initial-load.e2e-spec.ts`: totales 120/109/9/2, 5/17/109 en el catálogo, cero productos huérfanos y `010433218194` guardado con longitud 12

### Implementation for User Story 1

- [X] T010 [US1] Implementar el cargador en `api/src/catalog/load/catalog-loader.ts`: lectura del archivo, `import_rows` con `import_rows.line_number`, `import_rows.raw` e `import_rows.status`, y escritura de categorías, subcategorías y productos en **una sola transacción** con `SELECT pg_advisory_xact_lock(hashtext('catalog_initial_load'))`; el `errors` de `import_rows.errors` se llena con el código y el detalle del rechazo
- [X] T011 [US1] Registrar los duplicados del archivo como `duplicate`: gana el `UpdatedDate` más reciente y, en empate, la última línea (research R4), conservando el descartado dentro de `import_rows`
- [X] T012 [US1] Implementar el CLI en `api/src/load/cli.ts`: argumentos `--file`, `--json` y `--help`, resumen a stdout y códigos de salida 0 (con rechazos), 1 (falla de infraestructura) y 2 (uso inválido) según `contracts/load-cli.md`
- [X] T013 [US1] Ejecutar los escenarios 1 y 4 de `quickstart.md` sobre la base real y registrar la evidencia observada (totales y cero inicial)

**Checkpoint**: HU-01 satisfecha: el catálogo existe y toda fila del archivo está contabilizada.

---

## Phase 4: User Story 2 - Navegar Categoría → Subcategoría → Producto (Priority: P1)

**Goal**: Consultar la jerarquía completa y llegar a los productos de una subcategoría sin huérfanos.

**Independent Test**: `listCategories()` devuelve 5 categorías, `listSubcategories('BEB')` solo subcategorías de BEB y `listProductsBySubcategory(code)` devuelve los productos de esa subcategoría con fechas ISO 8601.

### Tests for User Story 2

- [X] T014 [P] [US2] Escribir la prueba e2e de navegación en `api/test/catalog/catalog-queries.e2e-spec.ts`: subcategorías por categoría, productos por subcategoría, `upcCode` como string de 12 caracteres, fechas `YYYY-MM-DDTHH:mm:ssZ` y cero huérfanos

### Implementation for User Story 2

- [X] T015 [US2] Implementar la capa de consultas en `api/src/catalog/queries/catalog-queries.ts` (`listCategories`, `listSubcategories`, `listProductsBySubcategory`) según `contracts/catalog-queries.md`, con los tipos exportados y sin endpoints HTTP en esta feature

**Checkpoint**: La jerarquía es consultable desde el código; los `GET` HTTP llegan con HU-03 por las guardas.

---

## Phase 5: User Story 3 - Repetir la carga sin duplicar (Priority: P2)

**Goal**: Ejecutar la carga dos veces deja el catálogo idéntico.

**Independent Test**: Segunda ejecución reporta 0 creados y los mismos totales de catálogo.

### Tests for User Story 3

- [X] T016 [US3] Extender `api/test/catalog/initial-load.e2e-spec.ts` con la segunda ejecución: `rows` idénticos, `created` en cero y conteos de catálogo sin cambios

### Implementation for User Story 3

- [X] T017 [US3] Reemplazar las escrituras de `import_rows` por `upsert` con `where: { lineNumber }` en `api/src/catalog/load/catalog-loader.ts`, reutilizando `import_rows.line_number`
- [X] T018 [US3] Cambiar las escrituras del catálogo en `api/src/catalog/load/catalog-loader.ts` a `createMany({ skipDuplicates: true })` y reportar en `load-summary.ts` la diferencia entre creados y ya existentes

**Checkpoint**: La carga es idempotente y el resumen distingue lo creado de lo conservado.

---

## Phase 6: User Story 4 - Cuentas de acceso listas tras la carga (Priority: P3)

**Goal**: Al terminar la carga existen los usuarios admin y manager con contraseña hasheada.

**Independent Test**: Después de `pnpm run load`, `admin@prueba.local` y `manager@prueba.local` existen una sola vez y su hash verifica con `bcrypt.compare`.

### Tests for User Story 4

- [X] T019 [US4] Agregar a `api/test/catalog/initial-load.e2e-spec.ts` la verificación de ambos usuarios, rol correcto, hash `$2b$10$` y ausencia de contraseña en texto plano

### Implementation for User Story 4

- [X] T020 [US4] Invocar `seedUsers()` de `api/prisma/seed.ts` al final de la carga en `api/src/catalog/load/catalog-loader.ts` y reflejar `users{created,kept}` en el resumen

**Checkpoint**: Las cuatro historias de HU-01 quedan cubiertas.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [X] T021 [P] Actualizar `README.md`: comando `pnpm run load`, totales esperados (120/109/9/2 y 5/17/109), idempotencia y el desvío de fechas del criterio 7 de HU-02
- [X] T022 [P] Registrar en `ia/README.md` las decisiones de esta feature: `csv-parse`, dos niveles, lock consultivo, fechas del sistema y ausencia de endpoints en esta entrega
- [X] T023 Correr la puerta de calidad completa en `api/`: `pnpm lint`, `pnpm test`, `pnpm test:e2e`, `pnpm build`
- [X] T024 Validar los 6 escenarios de `quickstart.md` y anotar la evidencia observada
- [X] T025 Marcar las tareas completadas en este archivo y proponer los mensajes de commit sin ejecutarlos

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sin dependencias
- **Foundational (Phase 2)**: depende de Setup; bloquea todas las historias
- **US1 (Phase 3)**: depende de Foundational
- **US2 (Phase 4)**: depende de Foundational y de que existan datos de US1 para la prueba e2e
- **US3 (Phase 5)**: depende de US1
- **US4 (Phase 6)**: depende de US1
- **Polish (Phase 7)**: depende de todas

### User Story Dependencies

- **US1 (P1)**: base del MVP sin dependencias de otras historias
- **US2 (P1)**: independiente en código; su prueba necesita un catálogo cargado
- **US3 (P2)**: modificada sobre US1
- **US4 (P3)**: modificada sobre US1

### Within Each User Story

- Pruebas antes de la implementación cuando exista un resultado observable claro
- Implementación en el orden: lectura → validación → persistencia → CLI
- Verificación de la historia antes de pasar a la siguiente

### Parallel Opportunities

- T003, T005, T006, T007 y T008 en paralelo dentro de Setup y Foundational
- T014 y T015 pueden trabajarse junto con T009-T013 una vez cerrada la fase Foundational

---

## Parallel Example: Foundational

```bash
# Archivos distintos, sin dependencia entre sí:
Task: "Implementar lectura CSV en api/src/catalog/csv/catalog-csv.ts"
Task: "Implementar normalización en api/src/catalog/csv/normalize-row.ts"
Task: "Prueba unitaria en api/test/catalog/normalize-row.spec.ts"
Task: "Prueba unitaria en api/test/catalog/catalog-csv.spec.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Setup y Foundational
2. US1 completa
3. Verificar totales 120/109/9/2 y 5/17/109
4. **PARAR y validar**: con esto ya se demuestra HU-01

### Incremental Delivery

1. US1 → catálogo cargado
2. US2 → jerarquía consultable
3. US3 → carga repetible
4. US4 → cuentas listas
5. Polish → documentación y puerta de calidad
