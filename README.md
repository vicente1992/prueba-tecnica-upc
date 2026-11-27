# Prueba Técnica – Catálogo de Productos UPC

Aplicación full-stack para administrar el catálogo de productos identificados por código UPC: **NestJS** (API), **Next.js** (Front) y **PostgreSQL**.

Las historias de usuario y los criterios de evaluación están en **`PruebaTecnica_Productos_UPC.md`**.

## Requisitos

- Node.js 22 LTS (el proyecto se probó con 22.23.2)
- pnpm 10 para `api/`, npm para `front/`
- Docker con Compose v2

## 1. Base de datos (PostgreSQL 16)

```bash
cp .env.example .env
docker compose up -d
docker compose ps          # el servicio "db" debe aparecer como (healthy)
```

Probar la conexión:

```bash
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "select 1"
```

Cadena de conexión: `postgresql://prueba:prueba123@localhost:5432/productos_upc`

Dentro del contenedor, el CSV está disponible en `/data/productos.csv` (solo lectura).

### Opcional: Adminer (cliente web)

```bash
docker compose --profile tools up -d
```

Abre http://localhost:8080. Usa el sistema PostgreSQL, el servidor `db`, el usuario `prueba`, la contraseña `prueba123` y la base `productos_upc`.

### Reiniciar desde cero

```bash
docker compose down -v     # elimina el contenedor y los datos
```

## 2. API (NestJS + Prisma)

`api/.env` está versionado a propósito: el enunciado pide que el proyecto se levante sin configurar nada. Trae credenciales de desarrollo descartables que coinciden con el `docker-compose.yml`; `api/.env.example` es su plantilla y el `JWT_SECRET` versionado no protege nada real.

```bash
cd api
pnpm install               # instala dependencias y genera el cliente Prisma
pnpm run db:setup          # genera el cliente, aplica migraciones y siembra usuarios
pnpm run load              # carga data/productos.csv en el catálogo
pnpm start:dev             # http://localhost:3000
```

Comandos disponibles:

| Comando | Qué hace |
|---|---|
| `pnpm run db:generate` | Regenera el cliente Prisma en `src/generated/prisma` |
| `pnpm run db:migrate` | Aplica las migraciones pendientes (`prisma migrate deploy`), idempotente |
| `pnpm run db:seed` | Crea los usuarios de la prueba si no existen |
| `pnpm run db:setup` | Los tres pasos anteriores en orden; el único comando necesario en un arranque limpio |
| `pnpm run db:reset` | **Solo desarrollo**: borra el esquema y vuelve a aplicar migraciones. Pide confirmación |
| `pnpm run load` | Ejecuta la carga inicial del catálogo desde `data/productos.csv` |
| `pnpm test` | Pruebas unitarias |
| `pnpm test:e2e` | Pruebas de integración contra la base de Docker en marcha |
| `pnpm lint` | oxlint con tipos |
| `pnpm build` | Compila a `dist/` |

El esquema se versiona con Prisma Migrate. La restricción `CHECK` del UPC y los triggers de auditoría no se expresan en `schema.prisma`, así que viven como SQL escrito a mano dentro de las migraciones (`api/prisma/migrations/`), y por eso el esquema es reproducible desde una base vacía con `pnpm run db:setup`.

### Carga inicial del catálogo

```bash
pnpm run load                        # carga ../data/productos.csv
pnpm run load -- --file <ruta>       # otro archivo
pnpm run load -- --json              # resumen legible por máquina
```

El archivo oficial se procesa en dos niveles: **las 120 filas entran a `import_rows`** con su número de línea y el motivo del rechazo, y **solo las válidas pasan al catálogo**. Nada se corrige en silencio; el archivo es la fuente del negocio y se conserva tal como vino.

Resultado esperado sobre una base vacía:

| Nivel | Total | Detalle |
|---|---|---|
| `import_rows` | 120 | 109 `loaded` · 9 `rejected` · 2 `duplicate` |
| Catálogo | 5 categorías · 17 subcategorías · 109 productos | |

Las nueve filas rechazadas y su causa:

| Línea | Causa |
|---|---|
| 32, 39, 45 | `upc_invalido` (11 dígitos, `4.24E+11`, letra `O`) |
| 81 | `subcategoria_no_pertenece` (BEB con LAC-LEC) |
| 86, 91 | `categoria_requerida`, `subcategoria_requerida` |
| 101, 106 | `fecha_invalida` (`2026-02-30`, `15/03/2026 10:00`) |
| 116 | `estructura_invalida` (columna extra ` Pack 2`) |

Los dos duplicados de UPC se resuelven por `UpdatedDate` más reciente y, en empate, por la última línea; el descartado queda registrado como `duplicate` con la línea ganadora.

La carga es **idempotente**: una segunda ejecución reporta `0 creados` en categorías, subcategorías y productos, y reutiliza las filas de `import_rows` por `line_number`. Todo el trabajo ocurre en una transacción con un lock consultivo, así que dos ejecuciones simultáneas se serializan, y si algo falla el catálogo queda intacto.

Se implementó como **comando de consola** y no como `POST /load`: el enunciado lo permite, evita un endpoint sin token que reescribe la base y deja la carga en un único paso documentado.

### Credenciales de prueba

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin@prueba.local` | `Admin123!` | `admin` (consulta, crea, edita y elimina) |
| `manager@prueba.local` | `Manager123!` | `manager` (solo consulta) |

Las contraseñas se guardan con **bcrypt** (costo 10) en `users.password_hash`. No hay contraseñas en texto plano en la base: la regla del enunciado de "leer la contraseña desde la base" se reemplaza por un reset administrativo, decisión documentada en **Supuestos y decisiones**.

## 3. Front (Next.js)

```bash
cd front
npm install
npm run dev -- -p 3001     # el enunciado espera el Front en 3001
```

`next dev` sin `-p` toma el puerto 3000 y choca con la API.

## Limitación conocida: Jest y los paquetes ESM de NestJS

NestJS 12 publica sus paquetes como **ESM únicamente** (`"type": "module"`, sin build CommonJS). Jest 30 solo puede hacer `require()` de un paquete ESM desde **Node 24.9 o superior**; con Node 22 aborta con `Jest encountered an unexpected token`.

Consecuencia práctica en este repositorio:

- Las pruebas unitarias cubren lógica que no importa el framework (por ejemplo el seed de usuarios y, más adelante, las reglas de productos y la verificación de permisos escritas como funciones puras).
- La prueba e2e de este entregable valida las restricciones **en PostgreSQL real**, sin cargar NestJS.
- Las pruebas HTTP con `@nestjs/testing` quedan pendientes de una decisión de toolchain: actualizar el runner a Node 24.9+, migrar `api/` a ESM completo, o usar Vitest para esos casos. Está anotado en `specs/001-database-setup/tasks.md` y en `ia/README.md`.

## Supuestos y decisiones

Cada desviación deliberada respecto del enunciado, con su motivo. El detalle técnico está en `ia/README.md`.

1. **El `JWT_SECRET` no lo envía el Front.** El enunciado pide que el Front mande `X-Jwt-Secret` en cada request; eso permitiría a cualquiera firmar un token con rol `admin`. El secreto vive en la API y el header se ignora si llega.
2. **Contraseñas con bcrypt, no en texto plano.** "Soporte lee la contraseña desde la base" se reemplaza por un reset administrativo. Se documenta porque es un requisito explícito que no se cumple al pie de la letra.
3. **Token con expiración.** El enunciado pide un token que no expire. Se usa `JWT_EXPIRES_IN` (8 h por defecto) para limitar el daño de una filtración: una credencial eterna sobrevive a cualquier copia. Un token vencido se rechaza con 401 igual que uno inválido.
4. **UPC como `CHAR(12)`.** La nota de HU-01 sugiere guardarlo como número; eso borra el cero inicial de `010433218194` y lo hace colisionar con `10433218194`. Se usa texto de 12 dígitos con `CHECK (upc_code ~ '^[0-9]{12}$')` y `UNIQUE`.
5. **El borrado es `DELETE /products/:id`.** La ruta `GET /products/:id/delete` del enunciado no se implementa (404): un borrado por enlace se dispara abriendo una URL, desde cualquier página, contra un usuario autenticado.
6. **Autorización por método HTTP.** `GET` para `admin` y `manager`; `POST`, `PUT`, `PATCH` y `DELETE` sólo para `admin`. La regla vive en un guard global, así que una ruta nueva de escritura queda protegida sin anotarla.
7. **Las fechas de auditoría son de la base.** `date_added` y `updated_date` los asigna PostgreSQL (defaults + triggers) e ignoran lo que envíe el cliente. Es una desviación del criterio 7 de HU-02, que pide aceptar esas fechas del formulario; se prioriza que la auditoría temporal no dependa de lo que declare el cliente.
8. **La carga inicial será un comando (`pnpm run load`), no `POST /load`.** Evita un endpoint sin autenticación. No se llama `import` porque `pnpm import` es un comando nativo de pnpm.
9. **El `.env` se versiona con credenciales descartables.** El enunciado lo exige para que el evaluador levante el proyecto sin configurar nada; el `JWT_SECRET` versionado no protege nada real y debe rotarse fuera de la prueba.
10. **`products` no guarda `category_code`.** La categoría se deriva de la subcategoría, así que un producto no puede quedar en una categoría contradictoria.
11. **"Cargar todas las filas tal como vienen" se cumple contabilizándolas, no insertándolas.** HU-01 pide no perder ningún registro; a la vez exige campos obligatorios y UPC único, que nueve filas del archivo incumplen. Se resuelve con dos niveles: las 120 filas quedan en `import_rows` con su motivo, y solo las 109 válidas entran al catálogo. Así no se pierde ni se inventa nada.
12. **El error de login no distingue usuario inexistente de contraseña incorrecta.** El enunciado pide decir cuál de los dos datos falló; un mensaje distinto convierte el login en un oráculo que revela qué cuentas existen. Ambas fallas responden 401 con el mismo texto genérico.
13. **CORS con lista blanca, no abierto.** El enunciado pide aceptar cualquier origen; con CORS abierto, cualquier página que el usuario visite puede leer respuestas autenticadas de la API desde su navegador. Se aceptan sólo los orígenes declarados en `CORS_ORIGINS` (por defecto `http://localhost:3001`). Para probar desde otro origen, se agrega a esa variable en `api/.env`; no hace falta tocar código.
14. **El login es `POST`, no `GET`.** El enunciado lo define como `GET /auth/login?username=&password=`. Una contraseña en la URL queda en el historial del navegador, en los logs del servidor y en cualquier proxy; se usa `POST /auth/login` con cuerpo JSON y el `GET` responde 405. El mismo criterio se aplica a la credencial: nunca viaja en la URL.

