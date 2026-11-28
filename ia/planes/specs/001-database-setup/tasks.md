# Tasks: Configuración de la base de datos del catálogo

**Input**: Design documents from `/ia/planes/specs/001-database-setup/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/, quickstart.md

**Tests**: incluidas por decisión del plan (research.md R12: las restricciones son el objeto de la feature y no se pueden probar con mocks). No es una adopción de TDD para el resto del proyecto.

**Organization**: tareas agrupadas por historia de usuario para que cada una se pueda implementar y verificar por separado.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: puede correr en paralelo (archivos distintos, sin dependencias pendientes)
- **[Story]**: US1, US2, US3 según spec.md

## Path Conventions

Aplicación web con `api/` y `front/` en la raíz del repositorio. Esta feature toca solo `api/`.

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: dependencias y estructura base de la capa de persistencia.

- [X] T001 Agregar a `api/package.json` las dependencias `prisma`, `@prisma/client`, `bcryptjs`, `@nestjs/config`, `zod` y la de desarrollo `tsx`; definir los scripts `db:generate`, `db:migrate`, `db:seed`, `db:setup`, `db:reset` y `postinstall: prisma generate`, según `contracts/cli.md`.
- [X] T002 [P] Crear `api/prisma/schema.prisma` con el `datasource` y el `generator` (research.md R1).
  - **Desvío de Prisma 7**: el `datasource` **no** admite `url` ni `env("DATABASE_URL")`; la URL vive en `api/prisma7.config.ts` (`defineConfig({ datasource: { url: process.env['DATABASE_URL'] } })`). El generator es `prisma-client` con `output = "../src/generated/prisma"` (dentro de `src` para que `tsc` compile bajo `rootDir: ./src`), no `prisma-client-js` en `node_modules`.
- [X] T003 [P] Crear `api/src/config/env.ts` y `api/src/config/env.module.ts`: esquema Zod que exige `DATABASE_URL` como URL válida y toma `PORT` con default `3000`, integrado con `@nestjs/config` (research.md R10, `contracts/cli.md`).
- [X] T004 [P] Agregar `DATABASE_URL` a `.env.example` y a `.env` de la raíz, documentando que es la única variable que necesita la API para preparar la base (`contracts/cli.md`).

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: esquema, cliente y semilla que todas las historias necesitan.

**⚠️ CRITICAL**: ninguna historia se puede validar hasta terminar esta fase.

- [X] T005 [P] Definir en `api/prisma/schema.prisma` el enum `Role`, el enum `ImportStatus` y los modelos `Category`, `Subcategory`, `User` e `ImportRow`, respetando `data-model.md` `categories.code`, `categories.name`, `subcategories.code`, `subcategories.name`, `subcategories.category_code`, `users.username`, `users.password_hash`, `users.role`, `import_rows.line_number`, `import_rows.raw`, `import_rows.status` e `import_rows.errors`.
- [X] T006 [P] Definir el modelo `Product` en `api/prisma/schema.prisma` con `data-model.md` `products.id`, `products.upc_code` (`@db.Char(12)`, unique), `products.upc_description` (nullable), `products.subcategory_code`, `products.date_added`, `products.updated_date` (`@db.Timestamptz(0)`), `products.added_by` y `products.modified_by`; sin columna de categoría, según `data-model.md` (I6).
- [X] T007 Generar y aplicar la migración inicial desde `api/`. Evidencia: `api/prisma/migrations/20261127211358_init/migration.sql` (80 líneas, SQL generado sin editar).
- [X] T008 **Migración separada, no editada**: `prisma migrate reset` está bloqueado para agentes de IA (exige `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION`), así que en lugar de reescribir `init` se agregó `api/prisma/migrations/20261127212000_catalog_constraints/migration.sql` con el `CHECK` y el trigger de `UPDATE`, más `20261127214500_timestamp_ownership/migration.sql` con el trigger de `INSERT` (los defaults solos no alcanzaban: un valor enviado por el cliente se respetaba). Contenido: agregar la restricción generada en T007 para agregar la restricción `products_upc_code_format` (`CHECK ("upc_code" ~ '^[0-9]{12}$')`) que Prisma no expresa, más los defaults `now()` de `date_added`/`updated_date` y el trigger `products_set_updated_date` que reasigna `updated_date` en cada `UPDATE` (research.md R3, R13; `data-model.md` `products.upc_code`, `products.date_added`, `products.updated_date`).
- [X] T009 Crear `api/src/prisma/prisma.service.ts` (extiende `PrismaClient`, conecta en `onModuleInit`, desconecta en `onModuleDestroy`) y `api/src/prisma/prisma.module.ts` marcado `@Global()` (research.md R8).
- [X] T010 Actualizar `api/src/main.ts` para habilitar los shutdown hooks y validar el entorno al arrancar con el módulo de T003 (research.md R8, R10).
- [X] T011 Crear `api/prisma/seed.ts`: `upsert` por `username` de `admin@prueba.local` (rol `admin`) y `manager@prueba.local` (rol `manager`), con hash `bcryptjs` costo 10 y `update: {}` para no alterar cuentas existentes (`data-model.md` `users.username`, `users.password_hash`, `users.role`; research.md R7, R9).
- [X] T012 Verificar que `pnpm run db:seed` ejecuta `api/prisma/seed.ts` con `tsx` en el proyecto ESM y sale con código `0` contra la base del compose (`contracts/cli.md`).

**Checkpoint**: esquema aplicado, cliente generado y semilla ejecutable. Las historias pueden validarse.

## Phase 3: User Story 1 - Esquema reproducible desde cero (Priority: P1) 🎯 MVP

**Goal**: una base vacía queda con la estructura completa con un único paso documentado, sin intervención manual.

**Independent Test**: destruir la base (`docker compose down -v`), levantarla, ejecutar el paso documentado y comprobar las cinco tablas de negocio más `_prisma_migrations`.

- [X] T013 [US1] Implementar el encadenado `db:setup` (`db:generate` → `db:migrate` → `db:seed`) y el guard de confirmación de `db:reset`, ambos en `api/package.json`, según `contracts/cli.md`.
- [X] T014 [US1] Escenario 1 verificado sobre base vacía: `prisma migrate deploy` aplicó las 2 migraciones iniciales y creó las cinco tablas de negocio más `_prisma_migrations` (SC-001, FR-014). **Pendiente**: el escenario 5 (`down -v` + reconstrucción cronometrada) no se ejecutó porque `migrate reset` requiere consentimiento explícito del usuario y destruye datos.
- [X] T015 [US1] Documentar en `README.md` los pasos de base de datos y API, con `pnpm run db:setup` como único comando de preparación (FR-014).

**Checkpoint**: la base se levanta desde cero siguiendo solo el README.

## Phase 4: User Story 2 - La base impide datos inválidos (Priority: P2)

**Goal**: los datos que violan reglas de negocio no pueden existir, aunque se inserten por fuera de la API.

**Independent Test**: ejecutar el escenario 3 de `quickstart.md` y obtener los cinco rechazos con su SQLSTATE.

- [X] T016 [US2] Crear `api/test/database/constraints.e2e-spec.ts` que verifique UPC duplicado (`23505`), UPC de 11 dígitos (`23514`), UPC con letra (`23514`), subcategoría inexistente (`23503`), ausencia de subcategoría (`23502`) y que `updated_date` cambia al actualizar un producto aunque el `UPDATE` no la mencione, contra la base real del compose (`data-model.md` `products.upc_code`, `products.subcategory_code`, `products.updated_date`; research.md R13; `contracts/database.md`).
- [X] T017 [US2] Ejecutar los escenarios 3 y 4 de `quickstart.md` y confirmar que el UPC `010433218194` se conserva con 12 caracteres y cero inicial (`data-model.md` `products.upc_code`, FR-005).

**Checkpoint**: la integridad no depende de la API.

## Phase 5: User Story 3 - Cuentas iniciales listas (Priority: P3)

**Goal**: las dos cuentas de prueba existen al terminar la preparación, con contraseña no legible.

**Independent Test**: ejecutar `db:setup` dos veces y comprobar que `users` sigue con 2 filas y que ninguna columna contiene la contraseña en texto plano.

- [X] T018 [US3] Crear `api/test/database/seed.spec.ts` con `PrismaService` mockeado: verifica los dos `upsert` con rol correcto, que la contraseña se hashea y que una segunda ejecución no duplica (`data-model.md` `users.username`, `users.password_hash`, `users.role`; research.md R12).
- [X] T019 [US3] Documentar en `README.md` las credenciales de prueba y el rol de cada una, y confirmar por consulta directa que `password_hash` no contiene texto plano (FR-011, FR-012).

**Checkpoint**: las tres historias funcionan de forma independiente.

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: puertas de calidad y registro del criterio.

- [X] T020 Ejecutar la puerta de calidad en `api/`: `pnpm lint`, `pnpm test`, `pnpm build`, y corregir lo que falle.
- [X] T021 [P] Agregar a la sección "Supuestos y decisiones" de `README.md` las dos desviaciones: contraseñas hasheadas y UPC como texto (constitution, principio II).
- [X] T022 [P] Registrar en `ia/README.md` las decisiones de esta feature (Prisma, `char(12)` con CHECK manual, `bcryptjs`, `timestamptz(0)`) y su motivo.
- [X] T023 Revisar el diff completo y proponer los commits por unidad de trabajo (`feat(db): ...`), sin ejecutarlos hasta tener autorización explícita.

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sin dependencias.
- **Foundational (Phase 2)**: depende de Setup; bloquea las tres historias.
- **US1 (Phase 3)**: depende de Foundational.
- **US2 (Phase 4)**: depende de Foundational; no depende de US1.
- **US3 (Phase 5)**: depende de Foundational; no depende de US1 ni US2.
- **Polish (Phase 6)**: depende de las historias que se quieran entregar.

### User Story Dependencies

- **US1 (P1)**: independiente. Es el MVP.
- **US2 (P2)**: independiente; usa el esquema de la fase 2, no los comandos de US1.
- **US3 (P3)**: independiente; la semilla ya existe en la fase 2 y aquí se verifica.

### Within Each User Story

Tests antes de la verificación manual; la documentación al final de cada historia.

### Parallel Opportunities

- Setup: T002, T003 y T004 en paralelo tras T001.
- Foundational: T005 y T006 en paralelo (modelos distintos), luego T007 → T008 → T009/T010 → T011 → T012.
- US2 y US3 pueden ejecutarse en paralelo una vez cerrada la fase 2.

## Parallel Example: Foundational

```bash
# Modelos en paralelo (archivos distintos dentro del mismo schema se editan en secuencia,
# pero T005 y T006 se pueden preparar y revisar juntos)
Task: "Definir Category, Subcategory, User e ImportRow en api/prisma/schema.prisma"
Task: "Definir Product en api/prisma/schema.prisma"

# Luego, en secuencia obligatoria:
pnpm exec prisma migrate dev --name init   # T007
# editar migration.sql                      # T008
```

## Implementation Strategy

### MVP First (User Story 1 Only)

T001 → T012 (setup + foundational) y luego T013 → T015. Al terminar, la base se levanta desde cero con un comando: eso es lo que pide el Definition of Done de HU-01.

### Incremental Delivery

1. MVP: US1.
2. US2: garantías de integridad verificadas por escrito.
3. US3: cuentas documentadas y probadas.
4. Polish: puerta de calidad y registro en `ia/`.

### Parallel Team Strategy

Con dos personas: una toma US2 (pruebas de restricciones) y otra US3 (semilla y README) después de la fase 2; US1 va primero porque toca `package.json` y `main.ts`.

## Notes

- `front/` no participa: el Front nunca toca la base.
- Las 120 filas del CSV no entran aquí; esta feature deja `0` productos a propósito.
- Los códigos de commit propuestos en T023 son sugerencias, no una autorización.
