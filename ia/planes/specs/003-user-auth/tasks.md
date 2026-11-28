# Tasks: Autenticación y permisos por rol

**Input**: Design documents from `ia/planes/specs/003-user-auth/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: incluidos. La constitución exige evidencia ejecutada por unidad de trabajo y el enunciado se evalúa contra una defensa en vivo, así que cada historia trae sus pruebas.

**Organization**: tareas agrupadas por historia de usuario para que cada una sea implementable y verificable por separado.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: puede ejecutarse en paralelo (archivos distintos, sin dependencias pendientes)
- **[Story]**: historia a la que pertenece la tarea (US1, US2, US3, US4)

## Path Conventions

Monorepo con dos apps independientes. Todo el trabajo de esta feature ocurre en `api/`; el Front todavía no existe.

---

## Phase 1: Setup (infraestructura compartida)

- [X] T001 Agregar `@nestjs/authentication@0.1.8` y `@nestjs/jwt@12.0.5` a las dependencias en `api/package.json` y correr `pnpm install`
- [X] T002 [P] Agregar `vitest@5.1.2` y `supertest` como dependencias de desarrollo en `api/package.json`
- [X] T003 Crear `api/vitest.config.ts` (unitarias, `globals: true`) y `api/vitest.e2e.config.ts` (suites `**/*.e2e-spec.ts`, ejecución en serie) y cambiar los scripts `test`/`test:e2e` a `vitest run` en `api/package.json`
- [X] T004 Migrar las 29 pruebas existentes a Vitest: borrar `api/jest.config.ts` y `api/test/jest-e2e.json`, quitar Jest/ts-jest de `api/package.json` y verificar que `api/test/catalog/*.spec.ts` y `api/test/database/*.spec.ts` siguen verdes sin cambios de lógica
- [X] T005 [P] Validar `JWT_EXPIRES_IN` (default `8h`) y `CORS_ORIGINS` (lista separada por comas, default `http://localhost:3000`) con Zod en `api/src/config/env.ts`, exponiendo los tipos en `Env`
- [X] T006 [P] Documentar `CORS_ORIGINS` en `api/.env.example` y agregar el valor por defecto en `api/.env`

## Phase 2: Foundational (bloquea todas las historias)

- [X] T007 [P] Crear la lista de métodos de escritura (`POST`, `PUT`, `PATCH`, `DELETE`) en `api/src/authorization/write-methods.ts`
- [X] T008 [P] Definir `AuthenticatedUser` y los claims de la credencial en `api/src/auth/auth.types.ts`, tomando `users.id`, `users.username` y `users.role` de `data-model.md` → `Usuario.id`, `Usuario.username`, `Usuario.role`
- [X] T009 Implementar `api/src/authorization/write-access.guard.ts`: deja pasar `GET` a cualquier sesión válida y exige rol `admin` para todo método de escritura, leyendo el rol de `Usuario.role` en `data-model.md`
- [X] T010 Implementar `api/src/authorization/authorization.module.ts` registrando el guard de escritura como guard global, después del de autenticación
- [X] T011 Implementar `api/src/auth/jwt-authentication.provider.ts`: extender `AuthenticationProvider`, registrar el provider, leer `Authorization: Bearer`, verificar con `JwtService` y cargar el usuario desde Prisma en cada petición (invariante I3 de `data-model.md`)
- [X] T012 Implementar `api/src/auth/auth.module.ts` con `AuthenticationModule.forRoot({ refreshToken: false })`, `JwtModule.register` con `JWT_SECRET`/`JWT_EXPIRES_IN` y el provider de T011
- [X] T013 Extraer `setupApp(app)` a `api/src/bootstrap.ts` (CORS con la lista de `CORS_ORIGINS` y `credentials: false`, `enableShutdownHooks`, validación de entrada) y usarlo desde `api/src/main.ts` y desde las pruebas
- [X] T014 Importar `EnvModule`, `PrismaModule`, `AuthModule` y `AuthorizationModule` en `api/src/app.module.ts`, con `AuthModule` antes de `AuthorizationModule`

## Phase 3: User Story 1 — Iniciar sesión y recibir una credencial (P1)

**Goal**: `POST /auth/login` devuelve `{ accessToken }` para las dos cuentas sembradas y el mismo 401 genérico para cualquier falla.

**Independent Test**: login correcto con ambas cuentas devuelve un JWT utilizable; usuario inexistente y contraseña incorrecta devuelven el mismo cuerpo y un tiempo comparable.

- [X] T015 [US1] Crear el esquema Zod del cuerpo (`username` y `password` obligatorios y no vacíos) en `api/src/auth/login-body.ts`, referenciando `data-model.md` → `Usuario.username`
- [X] T016 [US1] Implementar `api/src/auth/auth.service.ts`: buscar el usuario por `username`, comparar con `bcrypt.compare` contra `password_hash` usando un hash señuelo cuando no existe (regla 3 de `data-model.md` → `Usuario.password_hash`), y firmar la credencial con `JwtService` incluyendo `sub`, `username` y `role`
- [X] T017 [US1] Implementar `api/src/auth/auth.controller.ts` con `POST /auth/login` + `@HttpCode(200)`, marcado `@Public()`, que valida el cuerpo, devuelve `{ accessToken }` y el 401 genérico de `contracts/auth-api.md`
- [X] T018 [US1] Escribir la unitaria `api/test/auth/auth.service.spec.ts`: usuario inexistente y contraseña incorrecta producen el mismo resultado, el hash almacenado nunca aparece en la respuesta y el token trae `sub`, `username`, `role` y `exp`
- [X] T019 [US1] Escribir la suite HTTP `api/test/auth/login.e2e-spec.ts`: 200 con `accessToken` para ambas cuentas, 401 con el mismo cuerpo en las tres fallas, `X-Jwt-Secret` presente con cualquier valor da el mismo resultado que su ausencia, y `exp - iat` equivale a 8 horas
- [X] T020 [US1] Agregar a `api/test/fixtures/test-app.ts` el arranque de la app real (`Test.createTestingModule({ imports: [AppModule] })` + `setupApp`) reutilizable por las suites HTTP

## Phase 4: User Story 2 — Proteger los recursos (P1)

**Goal**: ninguna ruta responde sin credencial válida.

**Independent Test**: sin credencial, con credencial manipulada y con credencial vencida la respuesta es 401; con credencial válida la ruta responde.

- [X] T021 [US2] Usar la ruta existente de `api/src/app.controller.ts` como sujeto observable del guard: sin credencial responde 401 y con credencial válida responde 200
- [X] T022 [US2] Escribir la unitaria `api/test/authorization/catalog.policy.spec.ts` con la matriz de `contracts/authorization.md`: `admin` con ambos permisos, `manager` sólo lectura, rol desconocido sin permisos
- [X] T023 [US2] Escribir la suite HTTP `api/test/auth/authorization.e2e-spec.ts`: 401 sin `Authorization`, 401 con firma inválida, 401 con credencial vencida y 200 con credencial válida; en los tres rechazos el cuerpo es idéntico y no viaja ningún dato
- [X] T024 [US2] Verificar en `api/test/auth/authorization.e2e-spec.ts` que una ruta sin política declarada responde 403 a una sesión válida, confirmando que la autorización falla cerrada

## Phase 5: User Story 3 — Permisos diferenciados (P2)

**Goal**: `manager` no escribe; `admin` sí. La regla es el método HTTP: `GET` para ambos, cualquier otro método sólo para `admin`.

**Independent Test**: con sesión `manager`, una escritura devuelve 403 y el catálogo no cambia; con sesión `admin`, la misma operación no devuelve 403.

- [X] T025 [US3] Crear el controlador de sonda `api/test/fixtures/probe.controller.ts` con una ruta `GET` y una `DELETE` sobre el mismo recurso, montado sólo en el módulo de pruebas, para observar el guard por método
- [X] T026 [US3] Escribir la suite HTTP `api/test/auth/permissions.e2e-spec.ts`: `manager` recibe 403 en la ruta de escritura y 200 en la de lectura, `admin` recibe 200 en ambas, y una escritura rechazada no altera `products`
- [X] T027 [US3] Agregar a `api/test/auth/permissions.e2e-spec.ts` el caso de `DELETE` con sesión `manager`: 403 y el registro intacto; y que `GET /products/:id/delete` responda 404
- [X] T028 [US3] Escribir la suite HTTP `api/test/auth/cors.e2e-spec.ts`: un origen de `CORS_ORIGINS` recibe `Access-Control-Allow-Origin`, un origen ajeno no lo recibe, y el preflight acepta `Authorization` y no anuncia `X-Jwt-Secret`

## Phase 6: User Story 4 — Sesión persistente y cierre (P2)

**Goal**: la credencial vive en el almacenamiento local, el rol se relee de la base y cerrar sesión la descarta.

**Independent Test**: un token válido sigue sirviendo tras recargar; al cambiar el rol en la base el mismo token pierde escritura; sin credencial el catálogo responde 401.

- [X] T029 [US4] Escribir la suite HTTP `api/test/auth/session.e2e-spec.ts`: cambiar `users.role` a `manager` hace que un token emitido como `admin` reciba 403 sin esperar la expiración, y borrar el usuario hace que su token reciba 401
- [X] T030 [US4] Documentar en `README.md` el contrato de sesión del cliente: credencial en el almacenamiento local, sin secreto en el Front, y cierre de sesión que descarta la credencial sin endpoint en el servidor

## Phase 7: Polish

- [X] T031 [P] Documentar en `README.md` el inicio de sesión con `curl`, las dos cuentas, la vigencia de 8 horas, `CORS_ORIGINS` y la relación entre los ítems 1, 3, 12 y 13 de "Supuestos y decisiones"
- [X] T032 [P] Registrar en `ia/README.md` la tabla de decisiones de la feature: paquetes de primera parte, provider propio por el secreto de 19 bytes, hash señuelo, permiso y no verbo, lista blanca de CORS, migración a Vitest
- [X] T033 Ejecutar la puerta de calidad en `api/`: `pnpm lint`, `pnpm test`, `pnpm test:e2e`, `pnpm build`
- [X] T034 Validar los seis escenarios de `ia/planes/specs/003-user-auth/quickstart.md` con la API levantada y anotar los resultados observados
- [X] T035 Marcar las tareas completadas en `ia/planes/specs/003-user-auth/tasks.md` y proponer los mensajes de commit por unidad de trabajo, sin ejecutarlos

---

## Dependencies

```text
Phase 1 (Setup) ──▶ Phase 2 (Foundational) ──▶ US1 ──▶ US2 ──▶ US3
                                                    │        │
                                                    └────────┴──▶ US4 ──▶ Polish
```

- **T003/T004 antes de T018-T030**: las suites HTTP necesitan Vitest; sin la migración, importar `@nestjs/testing` en Jest falla en Node 22.
- **T011/T012 antes de T015-T017**: sin provider no hay guard; sin guard no hay 401.
- **T020 antes de T019/T023/T026/T028/T029**: las suites HTTP comparten el arranque de la app.
- **US2 depende de US1** sólo para obtener un token en las pruebas; la implementación del guard es independiente.
- **US3 y US4 son independientes entre sí** y pueden ejecutarse en paralelo una vez completo US2.

## Parallel Example

```bash
# Tras completar la Phase 2, estas tareas escriben archivos distintos:
Task: "T007 métodos de escritura en api/src/authorization/write-methods.ts"
Task: "T008 tipos de la credencial en api/src/auth/auth.types.ts"
Task: "T005 validación de entorno en api/src/config/env.ts"
```

## Implementation Strategy

**MVP**: Phase 1 + Phase 2 + US1. Con eso el login del contrato funciona y devuelve una credencial válida; es lo único que el evaluador necesita para empezar a probar.

**Incremental**: US2 cierra el catálogo (401), US3 separa los roles (403) y US4 cubre la sesión del cliente. Cada historia deja la suite verde y una unidad de trabajo commiteable.

**Nota sobre el alcance**: esta feature no expone rutas de productos. US2 y US3 se verifican contra la ruta existente de `app.controller.ts` y contra el controlador de sonda de T025; cuando HU-02 agregue el CRUD, esas rutas heredan el guard global y sólo tienen que declarar su permiso.
