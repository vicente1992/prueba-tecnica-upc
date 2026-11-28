# Phase 0 — Research: configuración de la base de datos

## R1. ORM: Prisma

**Decision**: Prisma con `prisma migrate` para el esquema y el cliente generado.

**Rationale**: es la decisión registrada del autor del proyecto y prevalece sobre cualquier alternativa. Cubre el requisito de reproducibilidad con migraciones versionadas y el cliente tipado reduce el trabajo de la carga y del CRUD que vienen después.

**Alternatives considered**: TypeORM (primera parte en NestJS 12, sin generación de cliente, pero descartado por decisión humana); Drizzle (más liviano, menos cómodo para migraciones SQL manuales).

## R2. Migraciones versionadas, nunca `db push`

**Decision**: `prisma migrate dev --name init` en desarrollo, `prisma migrate deploy` en la preparación documentada. `prisma db push` queda prohibido como mecanismo de entrega.

**Rationale**: `db push` sincroniza el esquema sin dejar historial; el Definition of Done de HU-01 pide "modelo creado de forma reproducible (migraciones o mecanismo equivalente)". Sin historial no hay forma de aplicar un cambio sobre una base existente (FR-015).

**Alternatives considered**: `db push` + script de recreación (simple, pero destruye datos y no es reproducible); volcar un `.sql` único a mano (funciona, pero pierde el flujo de Prisma y su cliente tipado).

## R3. El `CHECK` del UPC se escribe a mano en la migración

**Decision**: `upcCode String @unique @db.Char(12)` en `schema.prisma`, y en la migración generada se agrega `ALTER TABLE "products" ADD CONSTRAINT "products_upc_code_format" CHECK ("upc_code" ~ '^[0-9]{12}$');`.

**Rationale**: Prisma no expresa `CHECK` en el schema. Editarlo en la migración generada es el mecanismo oficial y deja la restricción versionada, que es lo que exige el principio III de la constitución.

**Alternatives considered**: validar solo en la API (rechazado: la integridad no puede depender de que la API se acuerde, y el CSV puede cargarse por otro camino); un trigger (más complejo, mismo efecto).

## R4. UPC como texto de 12 caracteres

**Decision**: `CHAR(12)` en la base y `String` en Prisma.

**Rationale**: el archivo de origen tiene `010433218194` con cero inicial; como entero pierde el cero y colisiona con `10433218194`. Verificado sobre el CSV real: es una colisión efectiva, no teórica.

**Alternatives considered**: `BIGINT` (pierde el cero inicial y rompe el `UNIQUE`); `VARCHAR` sin `CHECK` (acepta basura).

## R5. Clave primaria de productos: entero autoincremental

**Decision**: `id Int @id @default(autoincrement())` en `products`; `String @id` (código) en `categories` y `subcategories`; `Int` autoincremental en `users` e `import_rows`.

**Rationale**: el `id` del archivo de origen no sirve como clave (Id 2 y Id 50 se repiten), así que la clave es propia. El entero es el más simple de explicar en la defensa y el más barato en índices. El riesgo de enumeración es irrelevante: todos los endpoints requieren token.

**Alternatives considered**: UUID/cuid (evita enumeración, más pesado de leer en la defensa y en las pruebas manuales); clave compuesta (complejidad sin beneficio).

## R6. Fechas con `timestamptz(0)`

**Decision**: `DateTime @db.Timestamptz(0)` para `date_added` y `updated_date`.

**Rationale**: FR-010 pide UTC con precisión de segundos. `timestamptz` guarda el instante con zona y `(0)` descarta fracciones que el formato ISO 8601 del enunciado no muestra. Postgres normaliza a UTC al serializar.

**Alternatives considered**: `timestamp` sin zona (ambigua, depende del servidor); `timestamptz(3)` (guarda microsegundos que ninguna pantalla muestra y complica las comparaciones de idempotencia).

## R7. Hash de contraseñas con `bcryptjs`

**Decision**: `bcryptjs` con costo 10, en la semilla y en la autenticación posterior.

**Rationale**: el enunciado pide poder leer la contraseña desde la base; la constitución exige lo contrario y gana. `bcryptjs` es JavaScript puro: no necesita compilador nativo y no puede romper el `pnpm install` en la máquina del evaluador, que es el riesgo real con `bcrypt` o `argon2`.

**Alternatives considered**: `bcrypt` nativo (más rápido, requiere toolchain de compilación); `argon2` (mejor algoritmo, misma dependencia nativa); hash en la base con `pgcrypto` (ata el hash al motor y complica las pruebas).

## R8. `PrismaService` como provider de Nest

**Decision**: `PrismaService extends PrismaClient` con `onModuleInit` que llama a `$connect()` y `onModuleDestroy` que llama a `$disconnect()`; `PrismaModule` marcado `@Global()`; `app.enableShutdownHooks()` en `main.ts`.

**Rationale**: es el patrón documentado por Prisma para Nest y garantiza que la conexión se abra una vez y se cierre con el proceso, sin fugas en los tests.

**Alternatives considered**: instanciar `PrismaClient` en cada servicio (multiplica pools y complica el mockeo); inyectar la conexión cruda con `pg` (pierde el cliente tipado).

## R9. Semilla idempotente

**Decision**: `prisma/seed.ts` con `upsert` por `username` para `admin@prueba.local` y `manager@prueba.local`, ejecutado por `pnpm run db:seed` y encadenado en `db:setup`.

**Rationale**: cumple FR-012 y FR-016: correr la preparación dos veces no duplica cuentas ni cambia contraseñas ya existentes. El `upsert` con `update: {}` deja la cuenta intacta si ya existe.

**Alternatives considered**: `INSERT ... ON CONFLICT DO NOTHING` en SQL crudo (equivalente, pero fuera del flujo de Prisma); borrar y recrear usuarios (destruye datos y rompe la idempotencia conceptual).

## R10. Validación del entorno al arrancar

**Decision**: `src/config/env.ts` con un esquema Zod que exige `DATABASE_URL` y `PORT` (con default 3000), integrado con `@nestjs/config`; el proceso falla al arrancar si falta o está mal formada.

**Rationale**: FR-014 pide un único paso documentado sin intervención manual. Un error de configuración debe aparecer al arrancar, no en la primera consulta.

**Alternatives considered**: leer `process.env` directo (errores silenciosos); validar solo en la preparación (el servidor arrancaría roto).

## R11. Registro de importación con el crudo en `JSON`

**Decision**: `import_rows(id, line_number UNIQUE, raw JSONB, status, errors JSONB?)` con `status` en `loaded | rejected | duplicate`.

**Rationale**: FR-013 exige que ninguna fila del origen se pierda y que se pueda explicar por qué se rechazó. Guardar el crudo en `JSONB` evita acoplar el esquema a las columnas exactas del archivo y permite que la detección por "cantidad de columnas ≠ 9" se registre como motivo legible.

**Alternatives considered**: una columna por campo del CSV (rígido: la fila 118 tiene 10 campos y no encaja en 9 columnas); guardar el texto de la línea (no se puede consultar por campo).

**Nota de alcance**: la lógica que llena `import_rows` pertenece a la feature de carga del CSV. Aquí solo se crea la tabla y su contrato.

## R13. Fechas de alta y modificación propias de la base

**Decision**: `date_added` y `updated_date` con `DEFAULT now()` y un trigger `BEFORE UPDATE` que reasigna `updated_date`. El cliente no puede fijarlas.

**Rationale**: es una instrucción del autor del proyecto y además es la única forma de que la auditoría temporal sea confiable: un cliente puede enviar cualquier fecha, y el enunciado incluso pide aceptar lo que el formulario manda. Con la base como dueña, el dato siempre refleja cuándo ocurrió el cambio, aunque se escriba por fuera de la API.

**Consecuencia documentada**: el criterio 7 de HU-02 pide que el formulario envíe `DateAdded` y `UpdatedDate` y que "queden registrados tal como el usuario los ve". La API seguirá aceptando esos campos en el body para no romper el contrato, pero los ignora al persistir y devuelve los valores reales. Es una desviación deliberada, registrada en `README.md` y `ia/README.md` (principio II).

**Alternatives considered**: defaults sin trigger (nunca refleja la modificación); timestamps desde la aplicación (dos relojes distintos y falseables desde el cliente); `updated_date` a cargo del cliente (lo que pide el enunciado, pero la auditoría deja de ser confiable).

**Decision**: unitarios con `PrismaService` mockeado para la semilla (idempotencia, hash no legible); verificación de restricciones contra la base real del `docker-compose.yml` en `api/test/database/`, con `migrate deploy` previo.

**Rationale**: las restricciones son el objeto de esta feature: mockear la base probaría el mock, no la garantía. Los unitarios cubren la lógica de la semilla, que sí es código propio.

**Alternatives considered**: solo unitarios (no demuestran nada de la integridad, que es el corazón de la historia P2); Testcontainers (más limpio, pero agrega una dependencia y minutos de arranque en la máquina del evaluador cuando ya hay un compose con la base).
