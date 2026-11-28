# Implementation Plan: Estructura del catálogo y carga inicial

**Branch**: `002-catalog-initial-load` | **Date**: 2026-11-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/ia/planes/specs/002-catalog-initial-load/spec.md`

## Summary

Convertir `data/productos.csv` en el catálogo inicial de PostgreSQL sin perder ninguna fila: cada una termina cargada o registrada como rechazada/duplicada con su motivo, en una sola transacción, con un comando (`pnpm run load`) que se puede repetir sin duplicar nada. La carga también deja listas las dos cuentas de acceso reutilizando el seed de `001-database-setup`.

La decisión estructural: **no se filtra en silencio ni se "arregla" el archivo**. Las 120 filas entran a `import_rows` con su estado y sus motivos, y solo las válidas alimentan el catálogo limpio. Sin esa tabla no hay forma de demostrar el FR-004 ("ninguna fila desaparece sin dejar rastro") en la defensa.

## Technical Context

**Language/Version**: TypeScript 5.x sobre Node 22.23.2, ESM (`module: nodenext`)

**Primary Dependencies**: Prisma 7.10.1 + `@prisma/adapter-pg` (ya instalados), `csv-parse` 6.x (nuevo), `bcryptjs` y `zod` (ya instalados)

**Storage**: PostgreSQL 16 (`docker-compose.yml`, base `productos_upc`)

**Testing**: Jest 30 vía los scripts de `api/`; unitarias para parser/normalizador/duplicados, e2e contra la base de Docker para la carga completa

**Target Platform**: CLI de la API (`api/`) + capa de consultas reutilizable por la API

**Project Type**: Backend NestJS con un comando de línea de comandos; sin Front en esta feature

**Performance Goals**: carga completa de 120 filas en menos de 60 segundos (SC-002); medición real esperada por debajo de 5 segundos

**Constraints**: una sola transacción por ejecución (FR-011); ejecuciones simultáneas serializadas; sin endpoints HTTP en esta feature

**Scale/Scope**: 1 archivo de 120 filas, 5 categorías, 17 subcategorías, 109 productos

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Verificación | Estado |
|---|---|---|
| I. Stack obligatorio e inmutable | Solo Node 22 + TypeScript + Prisma + PostgreSQL 16 del compose. Ninguna pieza nueva fuera del stack. | PASS |
| II. Contrato explícito, desviación documentada | Las fechas las asigna la base (ya registrado en `README.md` §Supuestos y decisiones y en `ia/README.md`). La carga se expone como comando, que el enunciado permite explícitamente. Sin desviaciones nuevas. | PASS |
| III. Integridad del catálogo y del UPC | `CHAR(12)` + `CHECK` vienen de la feature 001; la carga valida el UPC como texto antes de insertar y no lo convierte nunca a número. Los rechazos van a `import_rows`. | PASS |
| IV. Autorización en el servidor | No aplica todavía: esta feature no expone endpoints. Las consultas quedan en la capa de servicio a la espera de las guardas de HU-03. | PASS |
| V. Trabajo incremental y documentación de IA | Commits por unidad de trabajo, `ia/README.md` actualizado con las decisiones de esta feature. | PASS |

Sin violaciones. No se abre la sección de Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
ia/planes/specs/002-catalog-initial-load/
├── spec.md
├── plan.md          ← este archivo
├── research.md      ← decisiones técnicas (Fase 0)
├── data-model.md    ← entidades, mapeo del archivo y ciclo de vida de la fila
├── quickstart.md    ← escenarios ejecutables de validación
├── contracts/
│   ├── load-cli.md          ← contrato del comando de carga
│   └── catalog-queries.md   ← contrato de las consultas de navegación
└── checklists/requirements.md
```

### Source Code (repository root)

```text
api/
├── src/
│   ├── catalog/
│   │   ├── csv/
│   │   │   ├── catalog-csv.ts       # lectura del archivo con csv-parse
│   │   │   └── normalize-row.ts     # normalización + validación por columna
│   │   ├── load/
│   │   │   ├── catalog-loader.ts    # transacción, duplicados, upserts, resumen
│   │   │   └── load-summary.ts      # tipos y formateo del resumen
│   │   └── queries/
│   │       └── catalog-queries.ts   # categoría → subcategorías → productos
│   └── load/
│       └── cli.ts                   # entrypoint de `pnpm run load`
├── test/catalog/
│   ├── normalize-row.spec.ts
│   ├── catalog-csv.spec.ts
│   └── initial-load.e2e-spec.ts
└── prisma/
    └── seed.ts                      # existente, se reutiliza
```

**Structure Decision**: la lógica de carga vive en `api/src/catalog/` como funciones puras testeables, y `api/src/load/cli.ts` es solo el cableado (resolver ruta, conectar Prisma, imprimir resumen, fijar exit code). El CLI no arranca Nest: evita el costo de DI y del ciclo de vida HTTP para un proceso que termina, y mantiene las pruebas unitarias libres de `@nestjs/*` (que hoy no cargan en Jest sobre Node 22).

## Phase 0: Outline & Research

Desconocidos que se resolvieron en [research.md](./research.md): parser CSV, alcance transaccional, política de duplicados, membresía subcategoría-categoría, idempotencia de `import_rows`, concurrencia, formato del resumen y ubicación del comando.

## Phase 1: Design & Contracts

- [data-model.md](./data-model.md): entidades, mapeo columna a columna, invariantes y ciclo de vida de una fila.
- [contracts/load-cli.md](./contracts/load-cli.md): invocación, opciones, códigos de salida, forma del resumen y catálogo de motivos de rechazo.
- [contracts/catalog-queries.md](./contracts/catalog-queries.md): consultas de navegación, formas de respuesta y comportamiento con listas vacías.
- [quickstart.md](./quickstart.md): seis escenarios ejecutables que prueban la feature de punta a punta.

### Re-evaluación del Constitution Check (post-diseño)

El diseño no agrega endpoints sin guardas, no cambia el esquema de la feature 001 y no introduce dependencias fuera del stack. Los cinco principios siguen en PASS; no hay sección de Complexity Tracking.

## Complexity Tracking

No aplica: no hay violaciones que justificar.
