# Implementation Plan: Autenticación y permisos por rol

**Branch**: `003-user-auth` | **Date**: 2026-11-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/003-user-auth/spec.md`

## Summary

Exponer el inicio de sesión (`POST /auth/login` con usuario y contraseña en el cuerpo) y proteger todo el catálogo con un guard global, sin tocar el esquema de base de datos: la tabla `users` de la feature 001 ya guarda el hash bcrypt y el rol. La credencial es un JWT HS256 firmado con el `JWT_SECRET` de la API, con el rol incluido y 8 horas de vigencia; la cabecera `X-Jwt-Secret` se acepta y se ignora. La autorización se decide por método: `GET` para ambos roles, cualquier otro método sólo para `admin`. El borrado es `DELETE /products/:id`; la ruta de borrado por enlace del contrato no se implementa.

Los dos paquetes de primera parte de NestJS 12 resuelven el caso: `@nestjs/authentication` para el guard global, la carga del usuario y la respuesta 401, y un guard propio por método para las escrituras. El secreto configurado tiene 19 bytes y `accessToken.key` exige 32, así que la firma se hace con `@nestjs/jwt` y la verificación se enchufa como `AuthenticationProvider` propio (receta del skill `nestjs-auth`).

## Technical Context

**Language/Version**: TypeScript 5 sobre Node 22.23.2, ESM (`module: nodenext`)

**Primary Dependencies**: `@nestjs/authentication` 0.1.8, `@nestjs/jwt` 12.0.5, `@nestjs/config` 12.1.1 (ya instalado), `bcryptjs` 3.0.3 (ya instalado), `zod` 4.6.7 (ya instalado, validación de la entrada) y Prisma 7.10.1 para leer usuarios

**Storage**: PostgreSQL 16 (contenedor `prueba-upc-db`), tabla `users` existente; sin migraciones nuevas

**Testing**: Vitest 5.1.2 para todo `api/`, incluida la suite existente, porque Jest 30 no puede cargar los paquetes `@nestjs/*` publicados como ESM en Node 22

**Target Platform**: API local en el puerto 3000; el Front (puerto 3001) consume el contrato

**Project Type**: aplicación web, servicio HTTP dentro de un monorepo con dos apps independientes

**Performance Goals**: login resuelto por debajo de un segundo en local, incluida la comparación bcrypt

**Constraints**: el contrato del enunciado manda en la forma de la respuesta (`{ accessToken }`), el token por `Authorization: Bearer` en consultas y por `token` en el cuerpo de las escrituras. El método del login se desvía a `POST` con cuerpo JSON: la contraseña no puede viajar en una URL, token por `Authorization: Bearer` en consultas y por `token` en el cuerpo de las escrituras. El CORS se desvía: sólo se aceptan los orígenes declarados en `CORS_ORIGINS` (por defecto `http://localhost:3001`)

**Scale/Scope**: dos cuentas, dos roles, dos permisos; ninguna administración de usuarios

## Constitution Check

*GATE: debe pasar antes de la Phase 0 y re-evaluarse después del diseño.*

| Principio | Estado | Evidencia |
|---|---|---|
| I. Stack obligatorio e inmutable | PASS | NestJS 12 + PostgreSQL 16 existentes; no se agrega otro runtime ni otro motor |
| II. Contrato explícito, desviación documentada | PASS | Forma de la respuesta y ubicación de la credencial implementadas tal cual (`{accessToken}`, Bearer y `token` en el cuerpo); las desviaciones —login por `POST` con cuerpo JSON, secreto solo en la API, credencial con 8 h de vigencia, error genérico y CORS con lista blanca— quedan en `spec.md` y se replican en `README.md` e `ia/README.md` |
| III. Integridad del catálogo y del UPC | PASS | No se modifica el esquema ni la carga; el rol se lee de la misma tabla `users` |
| IV. Autorización en el servidor | PASS | Guard global en la API, permisos verificados contra el rol almacenado, 401 sin credencial y 403 sin permiso |
| V. Trabajo incremental y documentación de IA | PASS | Entrega en unidades de trabajo con pruebas y documentación; las decisiones de IA se registran en `ia/README.md` |

Sin violaciones que justificar: **Complexity Tracking vacío**.

## Project Structure

### Documentation (this feature)

```text
specs/003-user-auth/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── auth-api.md
│   └── authorization.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
api/src/
├── auth/
│   ├── auth.module.ts              # authentication + jwt + controller + provider
│   ├── auth.controller.ts          # POST /auth/login, @Public()
│   ├── auth.service.ts             # verificación de contraseña y emisión de la credencial
│   ├── jwt-authentication.provider.ts
│   ├── login-body.ts               # esquema Zod del cuerpo
│   └── auth.types.ts               # AuthenticatedUser y claims de la credencial
├── authorization/
│   ├── authorization.module.ts     # AuthorizationModule con las políticas
│   ├── write-access.guard.ts       # método de escritura → sólo admin
│   └── write-methods.ts            # POST, PUT, PATCH, DELETE
├── config/
│   ├── env.ts                      # + JWT_EXPIRES_IN obligatorio con default
│   └── env.module.ts
└── main.ts                         # CORS con lista blanca y guard global activo

api/test/auth/
├── login.e2e-spec.ts               # US1: credencial válida, error genérico, cabecera ignorada
├── authorization.e2e-spec.ts       # US2 y US3: 401 sin credencial, 403 para manager
└── session.e2e-spec.ts             # US4: vigencia de la credencial y rol leído de la base
api/test/fixtures/
└── test-app.ts                     # arranque de la app Nest para las suites HTTP
```

**Structure Decision**: la autenticación y la autorización viven en dos módulos separados (`auth/` y `authorization/`) porque sus responsabilidades son distintas y el orden de importación importa: `AuthenticationModule` antes de `AuthorizationModule` o la aplicación no arranca. El catálogo no se toca en esta feature; las rutas de escritura de HU-02 quedan protegidas por el guard global sin declarar nada.

## Phase 0: Research

Resultado consolidado en [research.md](./research.md). Doce decisiones, ninguna `NEEDS CLARIFICATION` pendiente:

- R1 primer paquete de NestJS en vez de Passport, R2 secreto propio con `@nestjs/jwt` y provider propio, R3 contraseña verificada con comparación de tiempo constante, R4 permiso y no verbo, R5 rol leído de la base en cada petición, R6 error 401 genérico, R7 CORS con lista blanca de orígenes y credenciales deshabilitadas, R8 Vitest como único runner de `api/`, R9 suites HTTP con la app real y base real, R10 `JWT_EXPIRES_IN` validado en el arranque, R11 sin tablas nuevas, R12 logout en el cliente sin endpoint.

## Phase 1: Design

- [data-model.md](./data-model.md): reutiliza `users`; describe la credencial, la sesión del cliente y las reglas de vigencia y rol.
- [contracts/auth-api.md](./contracts/auth-api.md): `POST /auth/login`, formas de respuesta, cabeceras y códigos.
- [contracts/authorization.md](./contracts/authorization.md): matriz de permisos, ubicación de la credencial por método y semántica 401/403.
- [quickstart.md](./quickstart.md): seis escenarios ejecutables con `curl`.

## Post-Design Constitution Check

| Principio | Estado | Evidencia |
|---|---|---|
| I. Stack obligatorio e inmutable | PASS | Sólo paquetes oficiales de NestJS 12 sobre la base existente |
| II. Contrato explícito, desviación documentada | PASS | `contracts/auth-api.md` reproduce el contrato del enunciado; las tres desviaciones están en `spec.md`, `README.md` e `ia/README.md` |
| III. Integridad del catálogo y del UPC | PASS | Cero cambios de esquema, cero cambios en la carga; las pruebas de catálogo siguen verdes |
| IV. Autorización en el servidor | PASS | Toda ruta declara política o queda pública explícitamente; el rol se lee de la base |
| V. Trabajo incremental y documentación de IA | PASS | Unidades de trabajo con pruebas y documentación; registro en `ia/README.md` |

## Complexity Tracking

No aplica: no hay violaciones de la constitución que justificar.
