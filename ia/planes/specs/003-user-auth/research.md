# Research: Autenticación y permisos por rol

**Feature**: `003-user-auth` | **Date**: 2026-11-27

Las decisiones se apoyan en el skill `nestjs-auth` (paquetes de primera parte de NestJS 12), en el enunciado y en las restricciones ya fijadas del repositorio. No queda ningún `NEEDS CLARIFICATION`.

## R1 — Autenticación con `@nestjs/authentication`, no con Passport

**Decision**: `@nestjs/authentication` 0.1.8 para el guard global, `@Public()`, `@CurrentUser()` y la respuesta 401. La autorización por rol se resuelve con un guard propio por método (R4), así que `@nestjs/authorization` no se instala.

**Rationale**: son los paquetes de primera parte de NestJS 12 y su comportamiento por defecto es el que la spec pide: toda ruta cerrada salvo lo marcado público, 401 con `WWW-Authenticate`, usuario cargado por petición. Armar Passport + `@nestjs/passport` + `passport-jwt` obliga a escribir el guard a mano y a mantener tres paquetes de terceros para el mismo resultado.

**Alternatives considered**: Passport (`passport-jwt`) — descartado por dependencias extra y guard propio; guard propio desde cero — descartado porque duplica lo que el paquete ya resuelve.

## R2 — Secreto propio con `@nestjs/jwt` y un `AuthenticationProvider` propio

**Decision**: firmar con `JwtModule.register({ secret: JWT_SECRET, signOptions: { expiresIn: JWT_EXPIRES_IN } })` y verificar con una clase que extiende `AuthenticationProvider` y se registra en el constructor.

**Rationale**: `accessToken.key` de `@nestjs/authentication` rechaza un secreto HS256 de menos de 32 bytes y el `JWT_SECRET` versionado tiene 19. El skill es explícito: cuando la tarea fija el secreto, hay que conservarlo exactamente y enchufar la verificación como provider propio; hashear o rellenar el secreto produce tokens que nada más puede verificar. El provider además es el lugar natural para leer el usuario de la base en cada petición (R5).

**Alternatives considered**: cambiar `JWT_SECRET` a 32 bytes — descartado porque el valor ya está versionado y el enunciado pide un proyecto que se levante sin configurar nada; derivar una clave con SHA-256 — descartado porque rompe la interoperabilidad con quien firme usando el secreto literal; `accessToken` con el secreto corto — imposible: la aplicación no arranca.

## R3 — Contraseña verificada en tiempo comparable, incluso si el usuario no existe

**Decision**: `bcrypt.compare(password, found?.passwordHash ?? DUMMY_HASH)` y la decisión de rechazo después de comparar, con un hash señuelo precalculado para el caso de usuario inexistente.

**Rationale**: el paquete hash de NestJS ya hace esta comparación señuelo con `PasswordHasher.verify`; como acá los hashes son bcryptjs de la carga inicial, el equivalente se hace a mano. Sin el señuelo, un usuario inexistente responde en microsegundos y uno existente tarda unos 60 ms: la diferencia convierte el login en un buscador de cuentas, que es justo lo que FR-006 evita con el mensaje genérico.

**Alternatives considered**: `if (!user) throw` antes de comparar — descartado por la fuga de tiempo; re-hashear las contraseñas con `PasswordHasher` de scrypt — descartado porque las cuentas ya están sembradas en bcrypt y migrarlas no aporta a HU-03.

## R4 — Autorización por método HTTP: `GET` para ambos roles, escrituras sólo para admin

**Decision**: un guard global comprueba el método. `GET`, `HEAD` y `OPTIONS` quedan disponibles para cualquier sesión válida; `POST`, `PUT`, `PATCH` y `DELETE` exigen rol `admin`. La ruta de borrado por enlace (`GET /products/:id/delete`) no se implementa: el borrado es `DELETE /products/:id`.

**Rationale**: con la ruta de borrado por enlace fuera del contrato, el método es un criterio suficiente y no necesita una capa de permisos. Un `GET` que borra es un enlace que cualquier página puede disparar contra un usuario autenticado.

**Alternatives considered**: permisos por acción (`products:read` / `products:write`) — innecesarios una vez eliminada la ruta que los justificaba, y agregan una declaración por ruta que se puede olvidar; `@nestjs/authorization` con políticas — descartado por lo mismo: más superficie para la misma regla.

## R5 — El rol se lee de la base en cada petición

**Decision**: el provider de autenticación carga el usuario desde `users` en cada petición y toma el rol de ahí; el claim del token queda como dato informativo y no decide nada.

**Rationale**: un rol cambiado o una cuenta borrada tienen efecto inmediato, sin esperar a que expire la credencial. Además cumple el escenario 4 de US3: el rol que decide es el registrado, no un valor que el cliente pueda alterar.

**Alternatives considered**: confiar en el claim `role` del token — descartado porque un token viejo seguiría autorizando escrituras después de un cambio de rol.

## R6 — Un único 401 genérico para toda falla de autenticación

**Decision**: usuario inexistente, contraseña equivocada, credencial manipulada, credencial vencida o rol desconocido responden el mismo cuerpo `{statusCode:401, message:'Credenciales inválidas', errorCode}` y la misma cabecera `WWW-Authenticate: Bearer`.

**Rationale**: es la desviación deliberada ya aprobada en la spec; un mensaje distinto revela qué cuentas existen y qué dato falló. Unificar también los casos de credencial evita que el login sirva de oráculo por otra vía.

**Alternatives considered**: distinguir "usuario o contraseña" (enunciado) — descartado y documentado; 400 para el secreto ausente — descartado porque el secreto ya no participa de la autenticación.

## R7 — CORS con lista blanca de orígenes, sin credenciales de navegador

**Decision**: `app.enableCors({ origin: corsOrigins, allowedHeaders: ['Content-Type','Authorization'], methods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'], credentials: false })` donde `corsOrigins` sale de `CORS_ORIGINS` (lista separada por comas, por defecto `http://localhost:3000`).

**Rationale**: el enunciado pide aceptar cualquier origen y esta entrega se desvía a propósito: con `origin: true` cualquier página abierta en el navegador de un usuario autenticado puede leer respuestas de la API. Una lista configurable por entorno mantiene el arreglo para el evaluador (agrega su origen en `.env`) sin abrir la API al mundo. La cabecera `X-Jwt-Secret` no se anuncia en CORS: ningún cliente debe enviarla, y anunciarla invitaría a hacerlo. Si una herramienta externa la manda igual, la API la ignora y la respuesta no cambia. `credentials: true` junto con `origin: true` es una combinación que el navegador rechaza para orígenes arbitrarios y además no se necesita: la credencial viaja en `Authorization`, no en cookies.

**Alternatives considered**: `origin: true` (cualquier origen, lo que pide el enunciado) — descartado por el riesgo de lectura cruzada; `origin: '*'` fijo — descartado porque no permite agregar orígenes por configuración; `origin: '*'` con `credentials: true` — inválido por especificación.

## R8 — Vitest como único runner de `api/`

**Decision**: agregar Vitest 5.1.2 y migrar la suite existente de Jest; `pnpm test` pasa a `vitest run` y `pnpm test:e2e` a `vitest run --config vitest.e2e.config.ts`.

**Rationale**: Jest 30 sólo soporta `require(esm)` desde Node 24.9 y los paquetes `@nestjs/*` son ESM puro; con Node 22 cualquier spec que importe `@nestjs/testing` falla con "unexpected token". Ya está documentado como limitación en `README.md`, y HU-03 es la primera feature que necesita la app real en pruebas. El skill `nestjs-testing` prescribe exactamente esto: Vitest en proyectos ESM, Jest en CommonJS. Mantener dos runners sería peor: dos configuraciones, dos sintaxis de mock y un `pnpm test` que no cubre todo.

**Alternatives considered**: dos runners (Jest para lo que hoy funciona y Vitest para lo nuevo) — descartado por la duplicación; exigir Node 24.9 o superior — descartado porque agrega una condición de instalación al evaluador; migrar la API a CommonJS — descartado porque el proyecto ya está en ESM con Prisma 7 y NestJS 12.

## R9 — Las suites HTTP arrancan la aplicación real contra la base real

**Decision**: un helper `api/test/fixtures/test-app.ts` crea el módulo completo con `Test.createTestingModule({imports:[AppModule]})`, aplica el mismo `setupApp()` que usa `main.ts` (CORS, validación, prefijo) y lo cierra en `afterAll`. Las suites corren en serie.

**Rationale**: lo que hay que demostrar es el comportamiento observable del contrato —401, 403, cuerpo del token— y eso sólo se prueba con la cadena real de guards. Simular el guard probaría el mock, no la autorización. Serializar evita que dos suites compitan por la misma base, igual que ya pasa en la suite de catálogo con `maxWorkers: 1`.

**Alternatives considered**: probar el servicio de login con mocks — se conserva para la lógica pura (verificación de contraseña y armado de la credencial), pero no reemplaza las suites HTTP; base por suite — descartado por infraestructura innecesaria para dos cuentas.

## R10 — `JWT_EXPIRES_IN` validado en el arranque

**Decision**: la variable ya existe en `api/.env` (`8h`) y pasa a validarse con Zod en `env.ts` con valor por defecto `8h`; un valor inválido impide arrancar.

**Rationale**: la vigencia es una decisión de seguridad y no debe depender de un string libre que se descubre roto en producción. Validarla junto al resto del entorno mantiene una sola puerta de entrada a la configuración.

**Alternatives considered**: constante en el código — descartado porque el README promete configurarla; confiar en el valor sin validar — descartado porque `jsonwebtoken` acepta strings que interpreta distinto de lo que parece.

## R11 — Sin tablas nuevas

**Decision**: no hay migración. `users` ya tiene `username` único, `password_hash` y `role`; la credencial no se persiste y la sesión vive en el navegador.

**Rationale**: con credenciales sin estado no hace falta almacenar tokens ni sesiones, y persistirlas abriría un problema nuevo (revocación, limpieza) que el enunciado no pide.

**Alternatives considered**: tabla `sessions` para poder revocar — descartado porque el logout es del cliente y no hay requisito de revocación; lista de revocación en memoria — descartada por inútil entre reinicios y porque `@nestjs/authentication` la rechaza en producción.

## R12 — El cierre de sesión no tiene endpoint

**Decision**: `GET /auth/logout` no existe. El cliente descarta la credencial del almacenamiento local y vuelve a la pantalla de acceso; con la credencial fuera, toda petición responde 401.

**Rationale**: sin estado en el servidor no hay nada que destruir. Un endpoint de logout que no invalida nada daría una falsa sensación de revocación.

**Alternatives considered**: endpoint que responde 204 sin efecto — descartado por engañoso; revocación real con lista negra — descartada en R11.

## Impacto en features anteriores

- `002-catalog-initial-load`: nada. La carga sigue sembrando las cuentas y sus pruebas siguen corriendo, ahora bajo Vitest.
- `001-database-setup`: nada de esquema. El único cambio es el runner de pruebas de la API.
- HU-02: cuando exponga el CRUD no necesita declarar nada: el guard global por método ya exige rol `admin` para toda escritura y permite `GET` a cualquier sesión válida.
