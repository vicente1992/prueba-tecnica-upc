# Implementation Plan: Consulta del catálogo de productos

**Branch**: `005-product-catalog-query` | **Date**: 2026-11-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `ia/planes/specs/005-product-catalog-query/spec.md`

## Summary

Cerrar HU-04 en las dos mitades. En `api/`, dos rutas de lectura sobre el catálogo ya cargado: listado completo y detalle por identificador, servidas a `admin` y `manager` con la guarda por método que ya existe. En `front/`, la pantalla de productos con la tabla de seis columnas y la pantalla de detalle, protegidas por el guard de sesión de la feature 004 y sin ningún control de escritura.

La decisión que ordena el diseño: **esta historia no crea, edita ni elimina nada**. No hay migración, no hay escritura, no hay formulario. Es la primera feature del proyecto que sólo lee, y eso se aprovecha: la capa de consulta ya existe y está probada (`api/src/catalog/queries`), el guard por método ya distingue rol, y el cliente HTTP del Front ya maneja token, 401 y errores. Lo que falta es la superficie HTTP, la pantalla y un código de error para "no encontrado".

## Technical Context

**Language/Version**: TypeScript 5 sobre Node 22 (ESM) en la API; TypeScript 5, React 19.3 y Next.js 16.4.6 App Router en el Front

**Primary Dependencies**: ninguna nueva. API: `@nestjs/common`, `@nestjs/authentication` y el cliente Prisma generado que ya están instalados. Front: `next`, `react`, `tailwindcss` 4 y el `fetch` nativo

**Storage**: PostgreSQL 16 vía Prisma. Sólo lectura sobre `products`, `subcategories` y `categories`. Sin migración

**Testing**: Vitest 5 en `api/` (`pnpm test` unitario, `pnpm test:e2e` HTTP contra la base levantada). En `front/` no hay runner: verificación manual guiada por `quickstart.md` más el gate estático `npm run lint` + `npx tsc --noEmit` + `npm run build`

**Target Platform**: API en `http://localhost:3001`, Front en `http://localhost:3000` (desviación 16 del README respecto del enunciado)

**Project Type**: aplicación web de dos piezas con repositorio único (`api/` y `front/`)

**Performance Goals**: el listado de 120 productos responde y se pinta en menos de 2 s en local (SC-001); una sola consulta a la base por pantalla

**Constraints**: `cacheComponents` y `partialPrefetching` activos en Next 16 impiden prerenderizar datos de sesión; ambas pantallas se resuelven en el cliente. El listado no pagina: el techo conocido es el catálogo de la prueba

**Scale/Scope**: 2 rutas HTTP, 2 pantallas, 2 hooks, 2 módulos de contrato en el Front, 1 suite e2e nueva y 1 unitaria

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Estado | Evidencia |
|---|---|---|
| I. Stack obligatorio e inmutable | PASS | NestJS para la superficie HTTP, Next.js App Router para las pantallas, PostgreSQL como única fuente. Sin dependencias nuevas ni cambios de esquema |
| II. Contrato explícito, desviación documentada | PASS con nota | El contrato del enunciado se respeta en rutas y verbos (`GET /products`, `GET /products/:id`, ambos roles). Se documenta la salvedad ya conocida: mientras HU-02 no exista, la escritura forzada de un `manager` sobre `/products` responde 404 y no 403; la guarda ya está probada y el 403 aparece con las rutas de escritura. README e `ia/README.md` se actualizan al cerrar |
| III. Integridad del catálogo y del UPC | PASS | Historia de sólo lectura: ni migración ni escritura. El UPC viaja como texto de 12 dígitos, conservando ceros a la izquierda |
| IV. Autorización en el servidor | PASS | Las dos rutas son `GET`, permitidas a `admin` y `manager` por la guarda global existente. El Front no decide permisos: no hay acción de escritura que ocultar en esta historia |
| V. Trabajo incremental y documentación de IA | PASS | Unidades de trabajo con Conventional Commits; `ia/README.md` registra las decisiones de la feature al cerrar |

Sin violaciones que justifiquen `Complexity Tracking`.

## Project Structure

### Documentation (this feature)

```text
ia/planes/specs/005-product-catalog-query/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── products-api.md
├── checklists/
│   └── requirements.md
└── tasks.md              # lo genera /speckit.tasks
```

### Source Code (repository root)

```text
api/
├── src/
│   ├── app.module.ts                  # registra ProductsModule
│   ├── catalog/queries/
│   │   ├── catalog-query-types.ts     # + tipos de listado y detalle
│   │   └── catalog-queries.ts         # + listProducts(), findProductById()
│   ├── common/error-bodies.ts         # + PRODUCT_NOT_FOUND_BODY
│   └── products/
│       ├── products.module.ts
│       ├── products.controller.ts     # GET /products, GET /products/:id
│       └── products.service.ts        # orquesta las consultas y arma la respuesta
└── test/
    ├── catalog/catalog-queries.e2e-spec.ts   # se extiende
    └── products/
        ├── products-service.spec.ts
        └── products.e2e-spec.ts

front/
├── app/
│   ├── panel/page.tsx                 # + enlace al catálogo
│   └── products/
│       ├── page.tsx                   # listado
│       └── [id]/page.tsx              # detalle
├── components/
│   ├── products-table.tsx
│   ├── product-detail.tsx
│   └── products-error.tsx             # estado de error / vacío reutilizable
├── hooks/
│   ├── use-products-list.ts
│   └── use-product-detail.ts
└── lib/
    ├── api-error-contract.ts          # + código 'not-found'
    ├── api-errors.ts                  # + handler 404
    ├── products-contract.ts           # tipos y guardas de la respuesta
    └── products.ts                    # fetch del listado y del detalle
```

**Structure Decision**: se mantiene la organización existente — contratos y tipos en `<subject>-contract.ts`, comportamiento en el módulo que los usa, lógica de pantalla en `front/hooks/`. En la API, la consulta vive en `catalog/queries` (donde ya están las otras consultas del catálogo y sus pruebas) y la superficie HTTP en `products/`, siguiendo la separación que ya usan `auth/` y `authorization/`.

## Phase 0: Research

Resultados consolidados en [research.md](./research.md). Resumen de las decisiones que condicionan el diseño:

| Tema | Decisión |
|---|---|
| Forma del listado | Arreglo JSON plano, sin envoltorio `{ data }`, coherente con `POST /auth/login` |
| Campo `id` en el listado | Se incluye: sin él la pantalla no puede enlazar al detalle |
| Orden | `id` ascendente, estable entre visitas y alineado con el orden de carga |
| Identificador inválido o inexistente | 404 con cuerpo propio `PRODUCT_NOT_FOUND`, sin distinguir "no existe" de "no es numérico" |
| Fechas | ISO 8601 en UTC sin milisegundos (helper `toIsoUtc` existente); el Front formatea |
| Error 404 en el Front | Se agrega el código `not-found` al contrato de errores; hoy cae en `server-error` y miente |
| Escritura del manager | Sin cambios: la guarda por método ya responde 403; la prueba viva espera a HU-02 |

## Phase 1: Design & Contracts

- [data-model.md](./data-model.md): entidades de lectura, campos, reglas de validación del identificador y ausencia de transiciones de estado.
- [contracts/products-api.md](./contracts/products-api.md): forma exacta de `GET /products` y `GET /products/:id`, códigos 200/401/404 y la nota del 403 diferido.
- [quickstart.md](./quickstart.md): escenarios de validación ejecutables con `curl` y con el navegador, más el gate de calidad.

### Re-evaluación de la Constitución (post-diseño)

Sin cambios respecto del chequeo previo: el diseño no agrega dependencias, no toca el esquema, no crea escritura y no mueve la autorización al cliente. La única obligación nueva es documentar el 403 diferido y el código de error `not-found` en README e `ia/README.md` al cerrar.
