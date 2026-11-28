# Implementation Plan: Configuración de la base de datos del catálogo

**Branch**: `001-database-setup` | **Date**: 2026-11-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/ia/planes/specs/001-database-setup/spec.md`

## Summary

Crear el esquema persistente del catálogo en PostgreSQL 16 con Prisma: categorías, subcategorías, productos, usuarios y registro de importación, con las restricciones de integridad en la propia base (UPC `CHAR(12)` único con `CHECK`, subcategoría existente, campos obligatorios), migraciones versionadas reproducibles desde una base vacía, y una preparación idempotente que deja las cuentas `admin@prueba.local` y `manager@prueba.local` listas para iniciar sesión.

## Technical Context

**Language/Version**: TypeScript 5.x sobre Node 22 (ESM, `module: nodenext` según `api/tsconfig.json`)

**Primary Dependencies**: NestJS 12, Prisma + `@prisma/client` (versión fijada en `pnpm-lock.yaml` al instalar), `@nestjs/config`, Zod, `bcryptjs`

**Storage**: PostgreSQL 16 del `docker-compose.yml` entregado (`productos_upc` en `localhost:5432`)

**Testing**: Jest a través de los scripts de `api/` (`pnpm test`, que aplica `--experimental-vm-modules`); unitarios con `PrismaService` mockeado, verificación de restricciones contra la base real del compose

**Target Platform**: macOS/Linux con Docker Compose v2; es la máquina del evaluador, no un servidor gestionado

**Project Type**: backend de servicio web (feature slice dentro de `api/`)

**Performance Goals**: preparación completa en menos de 5 minutos desde una base vacía; consultas sobre 120 productos no requieren índices adicionales más allá de las claves y del `UNIQUE` del UPC

**Constraints**: migraciones versionadas (nunca `db push` como mecanismo de entrega); fechas en UTC con precisión de segundos; las restricciones críticas viven en la base, no solo en la API

**Scale/Scope**: 1 esquema, 5 tablas, 2 usuarios semilla, 120 filas de origen previstas para la carga posterior

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cómo lo cumple este plan |
|---|---|
| **I. Stack obligatorio e inmutable** | PostgreSQL 16 del compose entregado; sin cambios de stack. El ORM es libre según la constitución y Prisma es la decisión registrada del autor |
| **II. Contrato explícito, desviación documentada** | Dos desviaciones quedan registradas: contraseñas con hash (el enunciado pide poder leerlas) y UPC como texto (la nota técnica de HU-01 pide numérico). Ambas van al README y a `ia/README.md` |
| **III. Integridad del catálogo y del UPC** | `CHAR(12)` + `CHECK (upc_code ~ '^[0-9]{12}$')` + `UNIQUE` en la base; la subcategoría se resuelve por FK, así que no puede ser ajena; ninguna fila del origen se pierde porque `import_rows` guarda el crudo |
| **IV. Autorización en el servidor** | Fuera del alcance de esta feature, pero el esquema soporta el rol (`Role` enum) y la contraseña no legible. La semilla no crea tokens ni secretos |
| **V. Trabajo incremental y documentación de IA** | Un commit por unidad de trabajo (`feat(db): ...`), pruebas junto al esquema y registro del criterio en `ia/` |

**Gate**: pasa sin violaciones que justificar. La tabla de Complexity Tracking queda vacía.

## Project Structure

### Documentation (this feature)

```text
ia/planes/specs/001-database-setup/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   ├── cli.md           # superficie de comandos documentada
│   └── database.md      # invariantes y errores que la base garantiza
├── checklists/
│   └── requirements.md  # generado por /speckit.specify
└── tasks.md             # Phase 2 output (/speckit.tasks — no lo crea este comando)
```

### Source Code (repository root)

```text
api/
├── prisma/
│   ├── schema.prisma            # modelos y enums
│   ├── migrations/
│   │   └── <timestamp>_init/
│   │       └── migration.sql    # generada, con el CHECK agregado a mano
│   └── seed.ts                  # cuentas admin y manager, idempotente
├── src/
│   ├── config/
│   │   ├── env.ts               # validación de entorno con Zod
│   │   └── env.module.ts        # @nestjs/config tipado
│   ├── prisma/
│   │   ├── prisma.module.ts     # Global module
│   │   └── prisma.service.ts    # extiende PrismaClient, onModuleInit/onModuleDestroy
│   └── main.ts                  # habilita shutdown hooks
├── test/
│   └── database/
│       └── constraints.e2e-spec.ts   # restricciones contra la base real
└── package.json                 # scripts db:generate, db:migrate, db:seed, db:setup
```

**Structure Decision**: la persistencia vive en `api/prisma/` y `api/src/prisma/`, siguiendo la organización por módulos que ya usa el scaffold de Nest. El esquema no se comparte con `front/`: el Front nunca toca la base. La verificación de restricciones va en `api/test/database/` porque necesita la base real y no un mock.

## Complexity Tracking

> Sin violaciones constitucionales que justificar.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |
