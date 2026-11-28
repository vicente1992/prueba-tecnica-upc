# Tasks: Gestión de productos (CRUD)

**Input**: Design documents from `ia/planes/specs/006-product-crud/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/products-write-api.md, contracts/categories-api.md, quickstart.md

**Tests**: sí. La constitución exige evidencia ejecutada por unidad de trabajo y el plan declara dos suites e2e nuevas; cada suite se escribe antes de la implementación que la hace pasar (RED → GREEN).

**Organization**: tareas agrupadas por historia de usuario para que cada una sea implementable y verificable por separado.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: puede correr en paralelo (archivos distintos, sin dependencia de una tarea incompleta)
- **[Story]**: historia a la que pertenece la tarea (US1, US2, US3, US4)
- Cada descripción incluye la ruta exacta del archivo

## Path Conventions

- **API**: `api/src/`, `api/test/`
- **Front**: `front/app/`, `front/components/`, `front/hooks/`, `front/lib/`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: confirmar que la feature arranca sobre una base verde y sin migración

- [X] T001 Verificar prerrequisitos sin tocar código: `api/prisma/schema.prisma` ya tiene `upc_code CHAR(12) UNIQUE` con `CHECK`, la FK `subcategory_code` y las columnas de auditoría; `class-validator` y `class-transformer` están en `api/package.json`; `react-hook-form` está en `front/package.json`. No se crea migración.
- [X] T002 [P] Registrar la línea base del gate antes de escribir: `pnpm lint`, `pnpm test`, `pnpm build` en `api/` y `npm run lint`, `npx tsc --noEmit` en `front/` (referencias: `api/package.json`, `front/package.json`). Anotar el resultado observado; si algo falla en la base, se documenta antes de continuar.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: infraestructura compartida por las tres historias de escritura y por el formulario

**⚠️ CRITICAL**: ninguna historia puede empezar hasta cerrar esta fase.

- [ ] T003 [P] Crear `api/src/auth/current-user.decorator.ts` con `@CurrentUser()` que devuelve el `SessionUser` (`id`, `username`, `role`) adjuntado por la autenticación en `request.user`; no revalida el token.
- [ ] T004 [P] Crear `api/src/catalog/writes/product-write-types.ts` con la entrada de escritura normalizada (`upcCode`, `upcDescription: string | null`, `categoryCode`, `subCategoryCode`) y el actor (`username`), espejo de `catalog/queries/catalog-query-types.ts`.
- [ ] T005 [P] Agregar en `api/src/common/error-bodies.ts` los cuerpos `UPC_ALREADY_EXISTS_BODY` (`409`, `UPC_ALREADY_EXISTS`, «El código UPC ya existe») e `INVALID_CATEGORY_COMBINATION_BODY` (`400`, `INVALID_CATEGORY_COMBINATION`, «La subcategoría no pertenece a la categoría indicada»), con la misma forma que `PRODUCT_NOT_FOUND_BODY`.
- [ ] T006 [P] Crear `api/src/products/product-write.dto.ts` con `ProductWriteDto` para POST, PUT y PATCH: `upcCode` con `/^\d{12}$/`, `categoryCode` y `subCategoryCode` no vacíos, `upcDescription` opcional; mensajes en español que nombren el campo. Reglas canónicas en `data-model.md`: `ProductWriteDto.upcCode`, `ProductWriteDto.categoryCode`, `ProductWriteDto.subCategoryCode`, `ProductWriteDto.upcDescription`.
- [ ] T007 [P] Escribir primero `api/test/categories/categories.e2e-spec.ts` (debe fallar): `GET /categories` 200 para `admin` y `manager` con `code`, `name`, `subcategoryCount`; `GET /categories/:categoryCode/subcategories` filtrado, código normalizado (`beb` → `BEB`), código desconocido → `[]` 200; sin token → `401`.
- [ ] T008 [P] Implementar `api/src/categories/categories.service.ts` reutilizando `listCategories` y `listSubcategories` de `api/src/catalog/queries/catalog-queries.ts`; sin CRUD de categorías.
- [ ] T009 [P] Implementar `api/src/categories/categories.controller.ts` con `GET /categories` y `GET /categories/:categoryCode/subcategories`; ambos son `GET`, por lo que la guarda por método ya los habilita para los dos roles.
- [ ] T010 Crear `api/src/categories/categories.module.ts` y registrarlo en `api/src/app.module.ts` (depende de T008 y T009).
- [ ] T011 [P] Crear `api/test/fixtures/product-write-fixtures.ts`: constructor de cuerpo válido, generador de UPC únicos con prefijo `9900000000` y limpieza de los productos creados por las suites (evita contaminar el catálogo de 109 productos).

**Checkpoint**: el catálogo se puede leer por HTTP desde el Front y las piezas compartidas de escritura existen.

---

## Phase 3: User Story 1 - Registrar un producto sin salir del listado (Priority: P1) 🎯 MVP

**Goal**: un `admin` crea un producto desde una modal sobre el listado y la fila aparece sin navegar ni recargar.

**Independent Test**: con sesión `admin`, abrir `/products`, crear un producto válido desde la modal y comprobar la fila nueva en la tabla y la fila exacta en la base.

**Contrato**: `contracts/products-write-api.md` (POST), `contracts/categories-api.md`.

- [ ] T012 [US1] Escribir primero en `api/test/catalog/product-writes.e2e-spec.ts` los casos de `createProduct` (debe fallar): alta válida con auditoría del servidor, `upcCode` con ceros a la izquierda intacto, subcategoría inexistente o de otra categoría rechazada, duplicado pre-chequeado. Cita `data-model.md`: `products.upcCode`.
- [ ] T013 [US1] Implementar `createProduct` en `api/src/catalog/writes/product-writes.ts`: normaliza `categoryCode`/`subCategoryCode`, valida que la subcategoría exista y pertenezca a la categoría (`400 INVALID_CATEGORY_COMBINATION`), pre-chequea el UPC y escribe con `dateAdded`/`updatedDate` del reloj y `addedBy`/`modifiedBy` del actor. Cita `data-model.md`: `products.upcCode`, `products.addedBy`, `products.modifiedBy`, `products.dateAdded`, `products.updatedDate`.
- [ ] T014 [US1] Escribir primero en `api/test/products/products-write.e2e-spec.ts` los casos HTTP de `POST /products` (debe fallar): `201` con `ProductDetail`, `400` nombrando `upcCode`/`categoryCode`/`subCategoryCode`, `409 UPC_ALREADY_EXISTS`, `403` para `manager`, `401` sin token, campo `token` del cuerpo ignorado y auditoría no aceptada del cliente.
- [ ] T015 [US1] Extender `api/src/products/products.service.ts` con `createProduct` (delegación, traducción de la violación `P2002` a `409` y del caso de consistencia a `400`) y `api/src/products/products.controller.ts` con `POST /products` usando `@CurrentUser()` y `ProductWriteDto`; ajustar `api/src/products/products.module.ts` si hace falta.
- [ ] T016 [P] [US1] Extender `front/lib/api-error-contract.ts` con el código `'conflict'` y su mensaje, y `front/lib/api-errors.ts` con el handler `409` en `classifyResponse`.
- [ ] T017 [P] [US1] Crear `front/lib/categories-contract.ts` (tipos `CategorySummary`/`SubcategorySummary`, guardas y parseo con `unknown` en el borde) y `front/lib/categories.ts` (`fetchCategories`, `fetchSubcategories(categoryCode)` con `authorizedFetch`).
- [ ] T018 [US1] Extender `front/lib/products-contract.ts` con el cuerpo de escritura (`upcCode`, `upcDescription`, `categoryCode`, `subCategoryCode`; sin `dateAdded`, `updatedDate`, `addedBy` ni `modifiedBy`) y la guarda del resultado, y `front/lib/products.ts` con `createProduct`.
- [ ] T019 [US1] Crear `front/hooks/use-product-form.ts` con `react-hook-form` y sólo los campos `upcCode`, `upcDescription`, `categoryCode` y `subCategoryCode` (nada de `dateAdded`, `updatedDate`, `addedBy` ni `modifiedBy`): carga de categorías al abrir, subcategorías dependientes de la categoría elegida, limpieza de `subCategoryCode` al cambiar de categoría, validación local de obligatorios y pre-chequeo de UPC duplicado contra el listado cargado. Devuelve datos y callbacks, nunca JSX.
- [ ] T020 [US1] Crear `front/components/product-form-modal.tsx` presentacional sobre `<dialog>` nativo con `showModal()`, foco atrapado, `Esc` que cierra sin guardar, errores por campo y estado de envío; sólo renderiza los cuatro campos del formulario (sin fechas ni usuarios de auditoría) y lo que recibe del hook.
- [ ] T021 [US1] Extender `front/hooks/use-products-list.ts` con `reload()` que refresca conservando las filas visibles, y `front/components/products-table.tsx` con un render prop de acciones por fila (sin acciones concretas todavía).
- [ ] T022 [US1] Crear `front/hooks/use-products-screen.ts` (listado + rol + modal de alta + recarga tras el alta) y `front/components/products-screen.tsx` extraído de `front/app/products/page.tsx`; la página pasa la sesión del `SessionGuard` y la pantalla muestra «Nuevo producto» sólo para `admin`.

**Checkpoint**: alta completa por API y por pantalla, con duplicados y combinaciones inválidas rechazados.

---

## Phase 4: User Story 2 - Editar un producto existente (Priority: P2)

**Goal**: el mismo modal, precargado, actualiza un producto y refresca la fecha de modificación.

**Independent Test**: editar la descripción de un producto, guardar y comparar listado, detalle y respuesta del servidor.

- [ ] T023 [US2] Extender `api/test/catalog/product-writes.e2e-spec.ts` con `updateProduct` (debe fallar): refresco de `updatedDate` con espera mayor a 1 s por `Timestamptz(0)`, `addedBy`/`addedBy` originales intactos, duplicado de UPC de otro producto rechazado, producto inexistente → `404`.
- [ ] T024 [US2] Implementar `updateProduct` en `api/src/catalog/writes/product-writes.ts` conservando `dateAdded`/`addedBy` y refrescando `updatedDate`/`modifiedBy`. Cita `data-model.md`: `products.updatedDate`, `products.modifiedBy`, `products.dateAdded`, `products.addedBy`.
- [ ] T025 [US2] Extender `api/test/products/products-write.e2e-spec.ts` con `PUT /products/:id` y `PATCH /products/:id` (debe fallar): `200` con el producto actualizado, `404 PRODUCT_NOT_FOUND`, `400` de validación, `403` para `manager`.
- [ ] T026 [US2] Extender `api/src/products/products.service.ts` y `api/src/products/products.controller.ts` con `PUT` y `PATCH` sobre `:id` compartiendo `ProductWriteDto`, `ProductIdPipe` y el handler.
- [ ] T027 [US2] Extender `front/lib/products-contract.ts`/`front/lib/products.ts` con `updateProduct`, `front/hooks/use-product-form.ts` con modo edición precargado (el pre-chequeo de duplicado excluye el UPC propio) y `front/components/product-form-modal.tsx` con el título y el envío de edición.
- [ ] T028 [US2] Extender `front/hooks/use-products-screen.ts` con el producto en edición y `front/components/products-table.tsx`/`products-screen.tsx` con la acción «Editar» por fila, visible sólo para `admin`, y la recarga posterior.

**Checkpoint**: alta y edición comparten modal y ambas refrescan el listado.

---

## Phase 5: User Story 3 - Eliminar un producto con confirmación (Priority: P3)

**Goal**: borrar exige confirmación que identifica el producto y la fila desaparece.

**Independent Test**: eliminar un producto de prueba confirmando el diálogo y comprobar que ya no aparece ni en el listado ni en la consulta del catálogo.

- [ ] T029 [US3] Extender `api/test/products/products-write.e2e-spec.ts` con `DELETE /products/:id` (debe fallar): `204` sin cuerpo, producto ausente después, `404 PRODUCT_NOT_FOUND` para id inexistente y malformado, `403` para `manager`, y `GET /products/:id/delete` en `404`.
- [ ] T030 [US3] Implementar `deleteProduct` en `api/src/catalog/writes/product-writes.ts` con `deleteMany` y conteo, de modo que un id inexistente sea `404` sin excepción `P2025`.
- [ ] T031 [US3] Extender `api/src/products/products.service.ts` y `api/src/products/products.controller.ts` con `DELETE /products/:id` → `204` o `404 PRODUCT_NOT_FOUND`.
- [ ] T032 [US3] Extender `front/lib/products-contract.ts`/`front/lib/products.ts` con `deleteProduct` y crear `front/components/delete-product-dialog.tsx` presentacional que identifica el producto y distingue confirmar de cancelar.
- [ ] T033 [US3] Extender `front/hooks/use-products-screen.ts` con el producto a eliminar y la confirmación, `front/hooks/use-products-list.ts` con la recarga posterior al `204`, y `front/components/products-table.tsx`/`products-screen.tsx` con la acción «Eliminar» visible sólo para `admin`.

**Checkpoint**: el ciclo del CRUD se cierra sin navegar fuera del listado.

---

## Phase 6: User Story 4 - El servidor decide y los mensajes son claros (Priority: P4)

**Goal**: `manager` sin controles y rechazado si arma la petición a mano; 401, 404, 400 y fallo inesperado con mensajes comprensibles y sin detalle interno.

**Independent Test**: con token de `manager`, enviar escrituras directas y comprobar `403` y catálogo intacto; con `admin`, provocar 401, 404, 400 y un fallo inesperado y leer cada respuesta.

- [ ] T034 [US4] Extender `api/test/products/products-write.e2e-spec.ts` con la matriz de autorización y mensajes (debe fallar donde falte): `manager` recibe `403` en POST/PUT/PATCH/DELETE y la cantidad de productos no cambia; sin token `401`; id inexistente `404` sin detalle interno; `GET /products/:id/delete` `404`.
- [ ] T035 [US4] Revisar `api/src/common/contract-exception.filter.ts`: si un error no controlado no deja el detalle en el registro del servidor, agregar el `Logger` correspondiente conservando la respuesta `500 INTERNAL_ERROR` sin detalle (FR-015).
- [ ] T036 [US4] Verificar en `front/hooks/use-products-screen.ts`, `front/components/products-screen.tsx` y `front/components/products-table.tsx` que `session.role !== 'admin'` no renderiza ningún control de escritura, y que `403`, `401`, `404`, `400`, `409` y `5xx` se muestran con su mensaje propio sin detalle técnico.

**Checkpoint**: la pantalla es coherente para ambos roles y cada fallo tiene un mensaje distinguible.

---

## Phase 7: Polish & Cross-Cutting Concerns

- [ ] T037 [P] Retirar el aviso «Las rutas reales de escritura llegan con HU-02» de `front/hooks/use-session-summary.ts` y `front/components/session-summary.tsx`.
- [ ] T038 [P] Actualizar `README.md`: rutas nuevas, credenciales de prueba, y en «Supuestos y decisiones» las cuatro desviaciones (auditoría del servidor, credencial sólo en cabecera, error sin detalle técnico, `GET /products/:id/delete` en 404) más la asimetría `subCategoryCode` de entrada / `subcategoryCode` de salida.
- [ ] T039 [P] Registrar la feature 006 en `ia/README.md` (decisiones aceptadas, modificadas y rechazadas con su porqué), según la convención del repositorio.
- [ ] T040 Ejecutar `quickstart.md` completo (escenarios A–K) y la limpieza de los UPC `9900000000…`; anotar el resultado observado por escenario.
- [ ] T041 Correr el gate final: `api/` con `pnpm lint`, `pnpm test`, `pnpm test:e2e`, `pnpm build`; `front/` con `npm run lint`, `npx tsc --noEmit`, `npm run build`.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sin dependencias.
- **Foundational (Phase 2)**: depende de Setup; bloquea las cuatro historias.
- **US1 (Phase 3)**: depende de Foundational; entrega el MVP.
- **US2 (Phase 4)**: depende de Foundational y de la modal creada en US1 (T020, T022).
- **US3 (Phase 5)**: depende de Foundational y de la pantalla/lista de US1 (T021, T022).
- **US4 (Phase 6)**: depende de que existan las rutas de US1–US3 y de la pantalla.
- **Polish (Phase 7)**: depende de las historias que se quieran entregar.

### User Story Dependencies

- **US1 (P1)**: independiente tras Foundational. Es el MVP.
- **US2 (P2)**: reutiliza modal y listado de US1; sin US1 no hay formulario que precargar.
- **US3 (P3)**: reutiliza pantalla y listado de US1; el borrado es independiente de la edición.
- **US4 (P4)**: verifica el comportamiento del servidor que US1–US3 ya exponen.

### Within Each User Story

- La prueba se escribe y se ve fallar antes de la implementación que la hace pasar.
- Escritura de catálogo antes del servicio HTTP; servicio antes del controlador; contrato y cliente antes del hook; hook antes del componente.
- Cada historia cierra con su gate y su commit convencional.

### Parallel Opportunities

- T002, T003, T004, T005, T006, T007, T008, T009 y T011 tocan archivos distintos y pueden correr en paralelo tras T001.
- T016 y T017 son independientes entre sí.
- T037, T038 y T039 son independientes entre sí.
- Dentro de una historia, las tareas de API y de Front pueden avanzar en paralelo cuando no comparten archivo; `product-writes.ts`, `products.service.ts`, `products.controller.ts`, `use-product-form.ts`, `use-products-screen.ts` y `products-table.tsx` son de un solo dueño por historia.

---

## Parallel Example: Foundational

```bash
# Archivos distintos, sin dependencia entre sí:
Task: "Crear api/src/auth/current-user.decorator.ts"
Task: "Crear api/src/catalog/writes/product-write-types.ts"
Task: "Agregar cuerpos en api/src/common/error-bodies.ts"
Task: "Crear api/src/products/product-write.dto.ts"
Task: "Escribir api/test/categories/categories.e2e-spec.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Cerrar Phase 1 y Phase 2.
2. Implementar US1 (T012–T022).
3. **STOP y VALIDAR**: alta por API y por modal, duplicados y combinación inválida rechazados, catálogo con 109 + 1 productos y sin filas fantasma.
4. Demostrar el MVP antes de seguir.

### Incremental Delivery

1. US1 → alta desde la modal (MVP).
2. US2 → edición con la misma modal.
3. US3 → baja con confirmación.
4. US4 → matriz de autorización y mensajes.
5. Polish → documentación, quickstart y gate final.

Cada incremento deja el listado coherente con el catálogo y no rompe lo anterior.

---

## Notes

- [P] = archivos distintos y sin dependencia de una tarea incompleta.
- La etiqueta [Story] mapea cada tarea a su historia para trazabilidad.
- No hay migración: si una tarea descubre que hace falta tocar el esquema, es un cambio de plan, no una decisión de implementación.
- Los UPC de prueba usan el prefijo `9900000000` y se limpian al cerrar cada suite.
- Un `Timestamptz(0)` obliga a esperar más de un segundo para demostrar el refresco de `updatedDate`.
- Commit convencional por unidad de trabajo; nunca se commitea `front/pnpm-lock.yaml`.
