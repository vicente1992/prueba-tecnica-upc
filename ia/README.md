# Uso de inteligencia artificial en esta prueba

Este documento registra qué herramientas de IA se usaron, para qué, y qué se hizo con lo que produjeron.

## Herramientas

| Herramienta | Modelo | Uso |
|---|---|---|
| Claude Code | Opus 5.5 | Análisis inicial del enunciado y del CSV; redacción del plan de trabajo (`ia/analisis-y-lineamientos.md`, documento interno no versionado) |
| OpenCode | DeepSeek V4.1 Flash | Creación de `AGENTS.md`, configuración de Spec Kit, auditoría del plan contra el CSV real y el stack instalado, redacción de la documentación de `ia/` |
| Spec Kit (`specify-cli` 1.4.5) | — | Flujo de especificación: constitución del proyecto y, a partir de ella, especificaciones por historia de usuario |

No se usó IA generativa para escribir código de la aplicación todavía: al 2026-11-27 el repositorio contiene el enunciado, el dataset, el scaffold de `api/` y `front/`, la configuración de Spec Kit y esta documentación.

## Estructura

```
ia/
  README.md      # este archivo: herramientas, criterio y qué se aceptó o descartó
  prompts/       # prompts utilizados, con el resultado y la decisión tomada
```

El análisis detallado del enunciado y del CSV vive en `ia/analisis-y-lineamientos.md` como documento de trabajo interno: sustenta las decisiones de este README, pero no se versiona (está en `.gitignore`).

## Cómo se trabajó

1. **Análisis antes de codificar.** La IA leyó el enunciado, el `docker-compose.yml`, el `README.md` y el CSV, y produjo un plan con las trampas detectadas. Ese plan vive en `ia/analisis-y-lineamientos.md`, no se versiona y no forma parte de la entrega; lo que queda versionado es el criterio, en las tablas de aceptado, modificado y descartado de este README.
2. **Verificación contra los datos.** Ninguna afirmación del plan se dio por buena: se parseó el CSV con un script propio (módulo `csv` de Python) y se contaron filas, duplicados, formatos y fechas. Lo que no coincidió se corrigió en el plan y quedó anotado abajo.
3. **Verificación contra el stack.** Antes de fijar decisiones técnicas se leyó el `AGENTS.md` de `api/` que documenta NestJS 12 y se comprobó el comportamiento real de las herramientas (por ejemplo, que `pnpm import` es un comando nativo de pnpm).
4. **Constitución antes de especificar.** Se ratificó `.specify/memory/constitution.md` con los principios del proyecto, para que las especificaciones posteriores no reinventen las decisiones de seguridad y de integridad de datos.

## Qué se aceptó, qué se modificó y qué se descartó

### Aceptado

- **El diagnóstico central:** el enunciado contiene requisitos inseguros a propósito (`X-Jwt-Secret`, contraseñas legibles, token sin expiración, borrado por GET, auditoría enviada por el cliente, errores con detalle interno). Se acepta y se convierte en la columna vertebral de la sección "Supuestos y decisiones" del README.
- **El error de modelado del UPC:** guardarlo como número pierde el cero inicial del Id 102 y lo hace colisionar con el Id 103. Se acepta la propuesta de `char(12)` con `CHECK` y `UNIQUE`.
- **El `Id` del CSV no puede ser clave primaria:** el Id 2 y el Id 50 aparecen dos veces. Se acepta.
- **La carga en dos niveles** (`import_rows` cruda + catálogo limpio) como forma de cumplir "cargar todas las filas" sin violar las reglas de negocio.
- **La descripción vacía se acepta:** el enunciado solo obliga `upcCode`, `categoryCode` y `subCategoryCode`. Verificado contra el texto.
- **El CLI en lugar de `POST /load`:** evita un endpoint sin autenticación y cumple el "comando documentado" del Definition of Done.

### Modificado

| Lo que dijo la IA | Por qué se cambió | Qué se hizo |
|---|---|---|
| "Fila 118: coma sin comillas, la fila queda con 10 columnas" | El diagnóstico era impreciso. La línea real es `118,Cereal Maíz Azucarado 500g, Pack 2,930103105183,...`: hay un **campo extra** (`" Pack 2"`) que desplaza el UPC real a la columna de categoría | Se corrigió el diagnóstico y se cambió la detección: la carga rechaza por **cantidad de columnas ≠ 9**, no por comas en la descripción |
| "Carga inicial con `npm run import`" | `api/` usa pnpm, no npm; y `pnpm import` es un comando nativo de pnpm (genera `pnpm-lock.yaml` desde otro lockfile), así que un script llamado `import` quedaría tapado | El script se llama `load` y se documenta como `pnpm run load` |
| "Validar el dígito de control del UPC-A" (opcional) | De 114 UPC de 12 dígitos únicos, solo `600133890832` no lo cumple. Aplicarlo como regla dura eliminaría una fila legítima | Queda como **advertencia**, nunca como rechazo |
| "Validación con `class-validator`" | El `AGENTS.md` de `api/` documenta que NestJS 12 usa `StandardSchemaValidationPipe` con Zod/Valibot; `class-validator` sigue funcionando pero por otra vía | Se eligió Zod + `StandardSchemaValidationPipe` para no mezclar dos mecanismos |
| DTO de login con `class-validator` (`LoginDto`) y `ValidationPipe` global registrado en `bootstrap.ts` | Pedido del autor: el cuerpo del login se declara como DTO con decoradores, no como esquema Zod parseado a mano, y la validación vive en el arranque de la aplicación, no en una ruta suelta; `whitelist` descarta campos extra y `transform` recorta el usuario | Se evaluó un `exceptionFactory` que devolviera el 401 genérico ante cualquier cuerpo inválido; el autor prefirió ver el detalle del DTO, así que un cuerpo malformado responde el `400` estándar con sus mensajes y el `401` genérico queda sólo para credenciales incorrectas. Las variables de entorno siguen con Zod |
| "Prisma (más rápido) o TypeORM", con TypeORM como recomendación final | El autor del proyecto definió **Prisma** como ORM oficial; la recomendación de la IA se descarta por decisión humana | Prisma con `migrate dev` / `migrate deploy`, `upcCode` como `String @db.Char(12)` y el `CHECK` agregado a mano en la migración, `prisma generate` en `postinstall` |
| "El servidor llena `now()` y el usuario del JWT" en los campos de auditoría | Choca de frente con el criterio 7 de HU-02, que es obligatorio y pide que el formulario envíe esas cuatro fechas y queden registradas | Las **fechas** las asigna la base (default en el alta y trigger en cada actualización), por decisión del autor; `addedBy`/`modifiedBy` se aceptan del cliente y caen al usuario del JWT cuando faltan. La desviación del criterio 7 queda documentada en el README |
| Plan de commits en inglés con `chore: scaffold api and web projects` | Ese commit ya existía (`5edba05`) y el enunciado da los ejemplos en español | Se reescribió la tabla de commits en español y con el estado real de cada uno |
| "Guard por rol `@Roles('admin')`" | Aplicado por verbo HTTP, un manager podría borrar usando `GET /products/:id/delete`, que el propio enunciado define como GET | La autorización pasó a ser por **permiso** (`products:write`), verificado en el handler |
| "`DELETE /products/:id`" sin más | El enunciado puede probarse con la ruta literal, y el criterio de funcionalidad pesa 30 % | Se mantiene `DELETE` como principal y se agrega `GET /products/:id/delete` como compatibilidad, exigiendo `Authorization: Bearer` |

### Descartado

- **`POST /auth/login` como única vía, eliminando `GET`.** Se prefiere `POST`, pero la ruta `GET` del enunciado se conserva como alias mientras el tiempo lo permita: es la única forma de no perder puntos si el evaluador prueba el contrato literal.
- **Enviar el `X-Jwt-Secret` desde el Front.** Descartado sin excepción: anula la autenticación completa. El header se ignora si llega.
- **Contraseñas en texto plano para que "soporte las lea".** Descartado; se usa bcrypt y se documenta que soporte resetea.
- **Aceptar el UPC de 11 dígitos rellenando con ceros.** Descartado: crearía una colisión con el Id 102.
- **Reconstruir la fila 118 adivinando la posición de las columnas.** Descartado: el dato estaría inventado. Se conserva cruda en `import_rows` con motivo de rechazo.
- **El endpoint `POST /load` sin token.** Descartado a favor del comando `pnpm run load`.
- **La extensión `e2e` de Spec Kit con Playwright MCP.** Descartado: este proyecto no tiene harness E2E y habría agregado una dependencia que el evaluador no puede correr.
- **Copiar la constitución de otro proyecto.** Descartado: los principios se redactaron para este repositorio.

## Registro de verificación

Comandos y hallazgos que respaldan los números del plan (120 filas, 9 rechazadas, 111 válidas, 109 productos, 5 categorías, 17 subcategorías):

- Parseo del CSV con el módulo `csv` de Python: 120 filas de datos, una sola con 10 campos (línea 116, Id 118).
- Conteo de duplicados: `Id` 2 y `Id` 50 repetidos; UPC `778100434956` repetido en las líneas 3 y 17 (ambos Id 2, mismo producto) y `731135748917` en las líneas 10 y 11 (Ids 9 y 101, productos distintos).
- Validación de formato: 4 UPC no tienen 12 dígitos (Ids 103, 104, 105, 118).
- Validación de fechas: `2026-02-30` (Id 115) no existe en el calendario; `15/03/2026 10:00` (Id 116) no es ISO 8601.
- Dígito de control UPC-A recalculado sobre los 114 UPC de 12 dígitos únicos: solo `600133890832` falla.
- `pnpm import --help` devuelve el comando nativo de pnpm, lo que confirma el conflicto de nombres con un script `import`.

## Decisiones de la feature `001-database-setup`

| Decisión | Motivo | Alternativa descartada |
|---|---|---|
| **Prisma 7** con `prisma migrate` | Decisión del autor del proyecto; migraciones versionadas dan el "esquema reproducible" que pide el Definition of Done de HU-01 | `db push` (no deja historial) |
| **`upc_code` como `CHAR(12)` con `CHECK` escrito a mano en la migración** | Prisma no expresa `CHECK`; el `CHECK` es lo que impide que entre un UPC de 11 dígitos o con letras por fuera de la API | Entero (pierde el cero inicial y colisiona), `String` sin `CHECK` |
| **`bcryptjs` costo 10** | bcrypt en JavaScript puro: no requiere compilador nativo en la máquina del evaluador | `argon2`/`bcrypt` nativos, texto plano |
| **`timestamptz(0)`** | UTC en la base, segundos como resolución: suficiente para auditoría y evita milisegundos inventados | `timestamp` sin zona (ambiguo) |
| **Fechas de auditoría propiedad de la base** (defaults + triggers de `INSERT` y `UPDATE`) | El autor lo pidió explícitamente: la auditoría temporal no puede depender de lo que declare el cliente. Es una desviación del criterio 7 de HU-02 y queda en el README | Defaults solos (el cliente podía fijar la fecha al crear) |
| **Seed idempotente con `upsert` y `update: {}`** | Reejecutar la carga no debe resetear una contraseña ya definida | `deleteMany` + `create` (destruye cuentas reales) |
| **Un solo `PrismaService` global** | Cada `PrismaClient` abre su propio pool; varias instancias agotan conexiones | Un cliente por servicio |
| **Migraciones separadas en vez de editar la generada** | `prisma migrate reset` está bloqueado para agentes de IA; agregar una migración nueva es equivalente y deja el historial auditable | Reescribir `init` a mano (historial inconsistente) |

### Limitación de toolchain registrada

NestJS 12 publica sus paquetes como ESM exclusivamente y **Jest 30 solo acepta `require()` de ESM desde Node 24.9+**; con Node 22 las pruebas que importan `@nestjs/common` o `@nestjs/testing` no arrancan. Por eso:

- las pruebas unitarias cubren lógica sin framework (seed de usuarios, y a futuro las reglas de productos y permisos como funciones puras);
- la prueba e2e valida las restricciones contra PostgreSQL real, sin cargar NestJS;
- las pruebas HTTP con `@nestjs/testing` quedan como decisión pendiente (Node 24.9+, migrar `api/` a ESM completo, o Vitest). Está anotado en el README y en `specs/001-database-setup/tasks.md`.

## Decisiones de la feature `002-catalog-initial-load`

| Decisión | Motivo | Alternativa descartada |
|---|---|---|
| **`csv-parse` con `relax_quotes: false`** | El archivo tiene comas entre comillas y comillas escapadas; un `split(',')` corre las columnas y pierde filas | `split(',')`, expresiones regulares |
| **Rechazar por cantidad de columnas ≠ 9**, no por comas anidadas | La fila 118 no tiene una coma suelta: tiene un campo extra (` Pack 2`) que empuja el UPC real a la columna de categoría. Contar campos es el único diagnóstico estable | Buscar comas dentro de la descripción (no detecta este caso) |
| **Dos niveles: `import_rows` crudo + catálogo limpio** | HU-01 pide no perder ninguna fila y a la vez exige obligatorios y UPC único. Registrar las 120 y catalogar las válidas cumple ambas sin corregir datos en silencio | Descartar filas inválidas (se pierden registros), corregirlas automáticamente (se inventa información) |
| **Una transacción con `pg_advisory_xact_lock`** | Dos cargas simultáneas deben serializarse; un lock de proceso no protege contra otro proceso ni contra otro contenedor | Verificar antes de insertar (carrera entre el `select` y el `insert`) |
| **Idempotencia por `line_number` en `import_rows`** | La línea es la identidad natural de la fila del archivo y sobrevive a cambios de contenido entre versiones del CSV | Borrar y reinsertar todo (pierde el historial de rechazos) |
| **Duplicados de UPC: gana el `UpdatedDate` más reciente, empate por última línea** | Es la regla que un humano aplicaría con el archivo a la vista, y es determinista | Primera aparición (deja el registro viejo), error (bloquea la carga por datos del negocio) |
| **El CLI no arranca Nest** | Evita el contenedor de DI y mantiene las pruebas unitarias lejos de `@nestjs/*`, que hoy no cargan en Jest sobre Node 22 | Un `Command` de Nest (arrastra la limitación de toolchain a cada prueba) |
| **Fechas del archivo se validan pero no se aplican** | La base es dueña de `date_added` y `updated_date` (decisión del autor). El archivo se sigue validando para detectar fechas imposibles | Aceptar las fechas del archivo (contradice la decisión de auditoría) |
| **La carga también siembra usuarios** | Un evaluador que corre `pnpm run load` sobre una base vacía ya puede iniciar sesión; reutiliza el mismo seed idempotente | Pedir dos comandos (`db:setup` + `load`) para tener cuentas |
| **Pruebas e2e en serie (`maxWorkers: 1`)** | Comparten una sola base PostgreSQL; en paralelo, una suite que crea y borra catálogos de prueba rompe los conteos de otra | Base por suite (más infraestructura que la que el alcance justifica) |
| **Sin endpoints HTTP en esta feature** | `GET /products` y `GET /categories` son de HU-02/HU-03 y necesitan las guardas; la capa de consultas queda lista y probada | Montar endpoints sin autenticación para "adelantar" (habría que rehacerlos) |

## Decisiones de la feature `003-user-auth`

| Decisión | Motivo | Alternativa descartada |
|---|---|---|
| `@nestjs/authentication` 0.1.8 como guard global | Toda ruta cerrada por defecto, `@Public()` explícito y 401 con `WWW-Authenticate` sin escribir el guard | Passport + `passport-jwt`: tres paquetes de terceros para lo mismo |
| Firma con `@nestjs/jwt` y un `AuthenticationProvider` propio | El `JWT_SECRET` versionado tiene 19 bytes y `accessToken.key` exige 32; el secreto se conserva tal cual | Rellenar o hashear el secreto: produciría tokens que nadie más puede verificar |
| Hash señuelo al comparar contraseñas | Un usuario inexistente tarda lo mismo que uno con contraseña incorrecta | `if (!user) throw`: convierte el login en un buscador de cuentas |
| Un único 401 genérico | No revela si el usuario existe ni qué dato falló | Mensaje por caso, como pide el enunciado: se descartó por oráculo de cuentas |
| Login `POST` con cuerpo JSON | Una contraseña en la URL queda en historial, logs y proxies | `GET` con query string del enunciado: responde 404 |
| El secreto no viaja desde el cliente | Si el Front lo enviara, cualquiera que lea su código firma un token `admin` | `X-Jwt-Secret` enviado por el Front: se ignora en la API |
| Credencial con 8 h de vigencia | Una credencial eterna sobrevive a cualquier copia | Token sin expiración, como pide el enunciado |
| Autorización por método HTTP | Un guard global, sin declaraciones por ruta que se olviden | Permisos por ruta (`@Can`): más granular, pero agregaba un paquete y una declaración por controlador |
| `GET /products/:id/delete` no se implementa | Un enlace que borra se puede disparar desde cualquier página; el borrado es `DELETE` | Ruta de compatibilidad con el enunciado: permitía borrar con un `GET` |
| CORS con lista blanca (`CORS_ORIGINS`) | Con CORS abierto, cualquier página que el usuario visite lee respuestas autenticadas | `origin: true` del enunciado: se descartó por lectura cruzada |
| Rol releído de la base en cada petición | Un cambio de rol o un usuario borrado tienen efecto inmediato | Confiar en el claim `role` del token: un token viejo seguiría autorizando |
| Vitest en lugar de Jest | Jest 30 no carga los paquetes ESM de `@nestjs/*` en Node 22 | Dos runners en paralelo: dos configuraciones y un `pnpm test` incompleto |
| Filtro global que normaliza 401/403 | El guard devuelve `{message,error,statusCode}`; el contrato pide `{statusCode,message,errorCode}` | Reconstruir el cuerpo en cada controlador: repetitivo y fácil de olvidar |
| Cuerpos de error en `common/error-bodies.ts` | Un solo lugar define el texto y el `errorCode` que exige el contrato; el filtro, el guard y el login los comparten | Repetir el literal en cada `throw`: tres copias que se desincronizan en cuanto cambia un mensaje |
| Utilidades de autenticación en `auth/auth-utils.ts` | El hash señuelo y el rechazo genérico viven fuera del servicio, que queda sólo con la lógica de login | Dejarlos en `auth.service.ts`: el controlador importaba del servicio una excepción que no era suya |
