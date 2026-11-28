# Implementation Plan: Gestión de productos (CRUD)

**Branch**: `006-product-crud` | **Date**: 2026-11-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `ia/planes/specs/006-product-crud/spec.md`

## Summary

Cerrar HU-02 en las dos mitades. En `api/`, tres rutas de escritura sobre el catálogo (`POST /products`, `PUT`/`PATCH /products/:id`, `DELETE /products/:id`) más las dos rutas de lectura que alimentan los desplegables del formulario (`GET /categories`, `GET /categories/:categoryCode/subcategories`). En `front/`, la creación y la edición como un modal sobre la misma pantalla de listado, la eliminación con confirmación explícita y los controles visibles sólo para `admin`, con el servidor como autoridad final.

La decisión que ordena el diseño: **el esquema no cambia**. `upcCode` ya es `CHAR(12)` único con `CHECK`, la FK a subcategoría ya existe y las cuatro columnas de auditoría ya están. Lo que falta es la superficie HTTP, las reglas de consistencia (subcategoría pertenece a categoría declarada) y el formulario. La guarda por método de la feature 003 ya devuelve `403` a `manager` en cuanto las rutas existan; no se toca.

Dos desviaciones conscientes del enunciado quedan documentadas en `README.md` e `ia/README.md`: la auditoría la impone el servidor (no viaja desde el formulario), y la credencial viaja sólo en `Authorization`, nunca en el cuerpo. `GET /products/:id/delete` sigue sin implementarse (404).

## Technical Context

**Language/Version**: TypeScript 5 sobre Node 22 (ESM) en la API; TypeScript 5, React 19.3 y Next.js 16.4.6 App Router en el Front

**Primary Dependencies**: ninguna nueva. API: `class-validator` 0.15 y `class-transformer` ya instalados, con el `ValidationPipe` global (`whitelist`, `transform`) registrado en `bootstrap.ts`; Prisma 7 con `@prisma/adapter-pg`. Front: `react-hook-form` 7.92 ya instalado y exigido por la convención del proyecto

**Storage**: PostgreSQL 16 vía Prisma. Escritura sobre `products`; lectura sobre `categories` y `subcategories`. **Sin migración**: el esquema ya tiene `upc_code CHAR(12) UNIQUE`, la FK `subcategory_code` y las columnas de auditoría

**Testing**: Vitest 5 en `api/` (`pnpm test` unitario, `pnpm test:e2e` HTTP contra la base levantada, con limpieza de los UPC creados por la suite). En `front/` no hay runner: verificación manual guiada por `quickstart.md` más el gate estático `npm run lint` + `npx tsc --noEmit` + `npm run build`

**Target Platform**: API en `http://localhost:3001`, Front en `http://localhost:3000` (desviación 16 del README respecto del enunciado)

**Project Type**: aplicación web de dos piezas con repositorio único (`api/` y `front/`)

**Performance Goals**: cada mutación responde y se refleja en el listado en menos de 1 s en local (SC-001, SC-003); una sola consulta de escritura por operación y una recarga del listado después de cada mutación

**Constraints**: la sesión vive en `localStorage`, así que el formulario y la tabla se resuelven en el cliente (`cacheComponents` impide prerenderizar datos de sesión); `updated_date` es `Timestamptz(0)`, con precisión de segundos, lo que obliga a esperar más de un segundo en la prueba que demuestra que la edición refresca la fecha; el `ValidationPipe` global descarta campos no declarados en el DTO, incluidos los de auditoría que el enunciado pide enviar

**Scale/Scope**: 5 rutas HTTP (3 de escritura y 2 de lectura de catálogo), 1 modal reutilizado para crear y editar, 1 diálogo de confirmación de borrado, 2 hooks nuevos y 2 extendidos, 2 módulos de contrato en el Front, 2 suites e2e nuevas

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Estado | Evidencia |
|---|---|---|
| I. Stack obligatorio e inmutable | PASS | NestJS para la superficie HTTP, Next.js App Router para las pantallas, PostgreSQL como única fuente. Sin dependencias nuevas ni cambios de esquema |
| II. Contrato explícito, desviación documentada | PASS con nota | Rutas y verbos del enunciado (`POST`, `PUT`/`PATCH`, `DELETE`). Se documentan cuatro salvedades: auditoría impuesta por el servidor, credencial sólo en `Authorization`, errores sin detalle técnico en la respuesta y `GET /products/:id/delete` en 404. README e `ia/README.md` se actualizan al cerrar |
| III. Integridad del catálogo y del UPC | PASS | `upcCode` se valida como 12 dígitos y se apoya en el `UNIQUE` + `CHECK` ya existentes; un duplicado responde `409` sin escribir y una carrera la resuelve la restricción. La combinación categoría/subcategoría se valida en el servicio, de modo que un cuerpo armado a mano también es rechazado. Sin migración |
| IV. Autorización en el servidor | PASS | Las tres rutas de escritura las cubre la guarda por método existente: `admin` pasa, `manager` recibe `403` y el catálogo no cambia. Las dos rutas de categorías son `GET`, disponibles a ambos roles. El Front oculta controles como ayuda visual, nunca como permiso |
| V. Trabajo incremental y documentación de IA | PASS | Unidades de trabajo con Conventional Commits, gate por unidad y `ia/README.md` con las decisiones de la feature al cerrar |

Sin violaciones que justifiquen `Complexity Tracking`.

## Project Structure

### Documentation (this feature)

```text
ia/planes/specs/006-product-crud/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── products-write-api.md
│   └── categories-api.md
├── checklists/
│   └── requirements.md
└── tasks.md              # lo genera /speckit.tasks
```

### Source Code (repository root)

```text
api/
├── src/
│   ├── app.module.ts                     # registra CategoriesModule
│   ├── auth/current-user.decorator.ts    # SessionUser adjuntado por la autenticación
│   ├── catalog/
│   │   ├── queries/catalog-queries.ts    # reutiliza listCategories/listSubcategories
│   │   └── writes/
│   │       ├── product-write-types.ts    # entradas y resultados de escritura
│   │       └── product-writes.ts         # createProduct, updateProduct, deleteProduct
│   ├── categories/
│   │   ├── categories.module.ts
│   │   ├── categories.controller.ts      # GET /categories, GET /categories/:code/subcategories
│   │   └── categories.service.ts
│   ├── common/error-bodies.ts            # + UPC_ALREADY_EXISTS_BODY, INVALID_CATEGORY_COMBINATION_BODY
│   └── products/
│       ├── product-write.dto.ts          # ProductWriteDto (POST, PUT y PATCH)
│       ├── products.controller.ts        # + POST, PUT, PATCH, DELETE
│       ├── products.module.ts
│       └── products.service.ts           # valida, delega la escritura y traduce errores
└── test/
    ├── catalog/product-writes.e2e-spec.ts
    └── products/products-write.e2e-spec.ts

front/
├── app/
│   └── products/page.tsx                 # pasa la sesión a la pantalla
├── components/
│   ├── delete-product-dialog.tsx
│   ├── product-form-modal.tsx
│   ├── products-screen.tsx               # extraído de page.tsx
│   ├── products-table.tsx                # + render prop de acciones
│   └── session-summary.tsx               # retira el aviso "llegan con HU-02"
├── hooks/
│   ├── use-product-form.ts
│   ├── use-products-list.ts              # + reload()
│   ├── use-products-screen.ts
│   └── use-session-summary.ts            # retira el aviso "llegan con HU-02"
└── lib/
    ├── api-error-contract.ts             # + código 'conflict'
    ├── api-errors.ts                     # + handler 409
    ├── categories-contract.ts
    ├── categories.ts
    ├── products-contract.ts              # + tipos de escritura y guardas de resultado
    └── products.ts                       # + createProduct, updateProduct, deleteProduct
```

**Structure Decision**: se mantiene la organización existente — consultas del catálogo en `catalog/queries` (feature 005) y ahora escrituras en `catalog/writes`, con la superficie HTTP en módulos por recurso (`products/`, `categories/`). Los DTO de entrada viven junto al controlador que los recibe. En el Front, la lógica de formulario y de pantalla va a `front/hooks/`, los componentes sólo renderizan y los contratos de respuesta siguen en `lib/<subject>-contract.ts`.

## Phase 0: Research

Resultados consolidados en [research.md](./research.md). Resumen de las decisiones que condicionan el diseño:

| Tema | Decisión |
|---|---|
| Dónde vive la escritura | `catalog/writes`, espejo de `catalog/queries`; el servicio HTTP valida y traduce errores |
| Nombre del campo de subcategoría | La petición usa `subCategoryCode` (contrato del enunciado); la respuesta mantiene `subcategoryCode` (feature 005) |
| Validación de forma | `ProductWriteDto` con `class-validator` y el `ValidationPipe` global: `400` con la lista de campos inválidos |
| Consistencia categoría/subcategoría | Se resuelve en el servicio; combinación inexistente o ajena → `400 INVALID_CATEGORY_COMBINATION`, aunque el cuerpo venga fuera del Front |
| UPC duplicado | Pre-chequeo para el caso normal y captura de la violación `P2002` como red de seguridad → `409 UPC_ALREADY_EXISTS` |
| Auditoría | La impone el servidor con el usuario de la sesión y el reloj; los campos de auditoría del cuerpo se descartan por `whitelist` |
| Verbos de actualización | `PUT` y `PATCH` comparten cuerpo y handler; ambos reemplazan los campos editables |
| Borrado | `DELETE /products/:id` → `204`; inexistente → `404 PRODUCT_NOT_FOUND`; `GET /products/:id/delete` sigue en 404 |
| Categorías | `GET /categories` y `GET /categories/:code/subcategories` reutilizan las consultas ya probadas; código desconocido devuelve `[]` |
| Modal | `<dialog>` nativo con `showModal()`: foco atrapado, `Esc` cierra sin guardar y el foco vuelve al disparador |
| Formulario | `react-hook-form` (convención del proyecto); subcategorías dependientes de la categoría con limpieza al cambiarla |
| Pre-chequeo de duplicado | Se compara contra el listado ya cargado, excluyendo el propio producto en edición; el servidor sigue siendo la autoridad |
| Errores en el Front | Código nuevo `conflict` y handler `409`; `400`, `403`, `404` y `401` ya existen |

## Phase 1: Design & Contracts

- [data-model.md](./data-model.md): tablas sin cambios, modelos de petición y respuesta, reglas de validación por campo, reglas de auditoría y estados del formulario.
- [contracts/products-write-api.md](./contracts/products-write-api.md): forma exacta de `POST /products`, `PUT`/`PATCH /products/:id` y `DELETE /products/:id`, códigos 200/201/204/400/401/403/404/409/500 y la nota de las rutas que no se implementan.
- [contracts/categories-api.md](./contracts/categories-api.md): forma de `GET /categories` y `GET /categories/:categoryCode/subcategories`.
- [quickstart.md](./quickstart.md): escenarios ejecutables con `curl` y con el navegador, incluida la limpieza de los productos creados, más el gate de calidad.

### Re-evaluación de la Constitución (post-diseño)

Sin cambios respecto del chequeo previo: el diseño no agrega dependencias, no toca el esquema, no mueve la autorización al cliente y mantiene la integridad del UPC en la base. La obligación nueva es documentar al cerrar las cuatro desviaciones del enunciado (auditoría del servidor, credencial en cabecera, error sin detalle técnico, `GET .../delete` en 404) en `README.md` e `ia/README.md`, junto con la asimetría `subCategoryCode` de entrada / `subcategoryCode` de salida.
