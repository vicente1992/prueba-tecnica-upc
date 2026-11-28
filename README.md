# Prueba Técnica – Catálogo de Productos UPC

Aplicación full-stack para administrar el catálogo de productos identificados por código UPC: **NestJS** (API), **Next.js** (Front) y **PostgreSQL**.

Las historias de usuario y los criterios de evaluación están en **`PruebaTecnica_Productos_UPC.md`**.

## Requisitos

- Node.js 22 LTS (el proyecto se probó con 22.23.2)
- pnpm 10 para `api/`, npm para `front/`
- Docker con Compose v2

## 1. Base de datos (PostgreSQL 16)

```bash
cp .env.example .env      # trae los valores de ejemplo de desarrollo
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

Los `.env` **no se versionan**: las plantillas `.env.example` ya traen los valores de ejemplo de desarrollo que coinciden con el `docker-compose.yml`, así que levantar el proyecto es copiar cada plantilla una vez. Ninguna credencial real entra al repositorio.

```bash
cd api
cp .env.example .env      # trae los valores de ejemplo de desarrollo
pnpm install               # instala dependencias y genera el cliente Prisma
pnpm run db:setup          # genera el cliente, aplica migraciones y siembra usuarios
pnpm run load              # carga data/productos.csv en el catálogo
pnpm start:dev             # http://localhost:3001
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

### Autenticación

El inicio de sesión es `POST /auth/login` con cuerpo JSON y devuelve `{ accessToken }`:

```bash
curl -s -X POST http://localhost:3001/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}'
```

- La credencial es un JWT **HS256** firmado con `JWT_SECRET`, con el rol incluido, y vence según `JWT_EXPIRES_IN` (8 h por defecto).
- Cualquier falla de autenticación responde el mismo `401` genérico: usuario inexistente, contraseña incorrecta, credencial manipulada o vencida. No se puede deducir qué cuentas existen.
- El cuerpo del login se valida con un DTO de `class-validator` (`LoginDto`). Un cuerpo inválido —campo faltante, tipo incorrecto o contraseña de sólo espacios— responde `400` con el detalle de cada campo; el `401` genérico queda reservado para credenciales incorrectas, que es donde importa no revelar nada.

El cliente **no envía** `X-Jwt-Secret`: el secreto vive solo en la API y la cabecera se ignora si llega.
- La credencial viaja **sólo** en `Authorization: Bearer <accessToken>`, para cualquier método. El campo `token` en el cuerpo de las escrituras que pide el enunciado no se lee: duplicar la credencial multiplica los lugares donde queda registrada (ver desviación 15).
- **Autorización por método HTTP**: `GET` para `admin` y `manager`; cualquier otro método solo para `admin`. Un `manager` que intente escribir recibe `403` y el catálogo no cambia.
- `GET /products/:id/delete` **no existe**: un enlace que borra puede dispararse desde cualquier página. El borrado es `DELETE /products/:id`.
- La sesión vive en el `localStorage` del navegador. Cerrar sesión descarta la credencial; no hay endpoint de logout porque no hay estado en el servidor.
- CORS acepta solo los orígenes de `CORS_ORIGINS` (por defecto `http://localhost:3000`). Para probar desde otro origen, se agrega a `api/.env`.

### Rutas de productos y categorías

| Ruta | Roles | Respuesta |
|---|---|---|
| `GET /products` | `admin`, `manager` | `200` con la lista completa, ordenada por id |
| `GET /products/:id` | `admin`, `manager` | `200` con el detalle; `404` si no existe |
| `POST /products` | `admin` | `201` con el producto creado |
| `PUT /products/:id` | `admin` | `200` con el producto actualizado |
| `PATCH /products/:id` | `admin` | `200`; acepta el mismo cuerpo completo que `PUT` |
| `DELETE /products/:id` | `admin` | `204` sin cuerpo; `404` si no existe |
| `GET /categories` | `admin`, `manager` | `200` con el código, el nombre y cuántas subcategorías tiene cada categoría |
| `GET /categories/:categoryCode/subcategories` | `admin`, `manager` | `200` con las subcategorías de esa categoría; un código inexistente responde `[]` |

El cuerpo de escritura lleva `upcCode` (12 dígitos), `upcDescription` (opcional, vacío se guarda como `NULL`), `categoryCode` y `subCategoryCode` (los nombres del enunciado). La respuesta usa `subcategoryCode`, el nombre que ya tenía la lista desde la feature 005: la asimetría es sólo de nombres, el valor es el mismo. El `ValidationPipe` global descarta cualquier otro campo, así que `dateAdded`, `updatedDate`, `addedBy`, `modifiedBy` y `token` se ignoran si llegan.

`GET /health` es público y no lleva credencial: responde `200` con `{ "status": "ok", "database": "up" }`, o `503` con `"database": "down"` cuando la base no responde. Sirve de sonda para un healthcheck externo.

Un cuerpo inválido responde `400` con el detalle de cada campo y nombra el que falta; una subcategoría que no pertenece a la categoría indicada responde `400` con `INVALID_CATEGORY_COMBINATION`; un UPC repetido responde `409` con `UPC_ALREADY_EXISTS` y el catálogo no cambia. La administración de categorías y subcategorías queda fuera de alcance: esas rutas sólo leen.

## 3. Front (Next.js)

```bash
cd front
cp .env.example .env         # NEXT_PUBLIC_API_URL=http://localhost:3001
npm install
npm run dev                  # el Front queda en 3000 (el script ya fija el puerto)
```

El Front ocupa el 3000; la API escucha en 3001 (`PORT` en `api/.env`). Cambiar esos puertos obliga a tocar `NEXT_PUBLIC_API_URL` y `CORS_ORIGINS`, que es la razón de dejarlos explícitos en ambos `.env.example`.

`NEXT_PUBLIC_API_URL` es la única configuración del Front. No existe variable para el secreto de firma ni para la credencial: el secreto no se envía y la credencial vive sólo en `localStorage` (desviaciones 1, 3 y 15).

### Qué hace la interfaz

| Pantalla | Comportamiento |
|---|---|
| `/login` | Formulario con usuario y contraseña. Un error de credenciales muestra el mismo mensaje para usuario inexistente y contraseña incorrecta; un cuerpo inválido muestra el detalle del campo. |
| `/` | Redirige a `/products`. Sin credencial, la guarda de esa pantalla lleva a `/login`. |
| `/products` | Catálogo con UPC, descripción, categoría, subcategoría, fecha de alta y fecha de modificación, una fila por producto y un enlace al detalle. Un `admin` además crea desde un modal en la misma pantalla, edita en ese mismo modal y elimina con confirmación. Sin credencial redirige a `/login?next=%2Fproducts`. |
| `/products/:id` | Detalle con todos los campos del producto, incluidos los códigos de categoría y subcategoría y quién lo creó y modificó. Un identificador inexistente muestra `No encontramos ese producto.`, no un error del servidor. |
| Encabezado | Visible en todas las pantallas con sesión: enlace al catálogo, usuario, rol y **Cerrar sesión**. Descarta la credencial con `router.replace` y el cierre se propaga a las demás pestañas abiertas. |

El rol se muestra en el encabezado y es informativo: los permisos los decide la API en cada petición. En `/products`, un `manager` no ve ni el botón de alta ni los controles de cada fila; las escrituras le responden `403`.

### HU-02 y HU-04: escritura real y criterio verificado

La lista de `/products` cubre los criterios 1 a 3 de HU-04 y el 1 de HU-02: las seis columnas pedidas, el detalle completo y un `manager` sin opciones de crear, editar ni eliminar.

El criterio 4 de HU-04 —un `manager` que intenta escribir recibe `403`— ahora es observable contra las rutas reales: la guarda global autoriza por método HTTP, así que `POST`, `PUT`, `PATCH` y `DELETE /products*` quedan protegidos sin anotarlos uno por uno. La matriz de autorización se prueba en `api/test/products/products-write.e2e-spec.ts`.

El formulario de alta y edición es un modal sobre la misma pantalla de listado, no una ruta aparte. Pide sólo `upcCode`, `upcDescription`, `categoryCode` y `subCategoryCode`; las fechas y los usuarios de auditoría los fija el servidor. El modal ofrece las categorías existentes y, al elegir una, sus subcategorías; cambiar de categoría limpia la subcategoría elegida. Antes de enviar, el Front compara el UPC contra la lista ya cargada, pero la decisión final es de la API (unique en la base).

## Pruebas: Vitest en lugar de Jest

NestJS 12 publica sus paquetes como **ESM únicamente** (`"type": "module"`, sin build CommonJS). Jest 30 solo puede hacer `require()` de un paquete ESM desde **Node 24.9 o superior**; con Node 22 aborta con `Jest encountered an unexpected token`. Por eso `api/` usa **Vitest 5**, que trabaja ESM de forma nativa.

```bash
cd api
pnpm test          # unitarias, sin framework de Nest
pnpm test:e2e      # HTTP contra la app real y la base real
```

- Las unitarias cubren lógica pura: verificación de contraseña, armado de la credencial, clasificación de métodos.
- Las suites HTTP levantan la aplicación completa con `@nestjs/testing` y hablan con PostgreSQL: credenciales, 401, 403, CORS y releída del rol.
- Las suites corren en serie porque comparten la misma base.

## Supuestos y decisiones

Cada desviación deliberada respecto del enunciado, con su motivo. El detalle técnico está en `ia/README.md`.

1. **El `JWT_SECRET` no lo envía el Front.** El enunciado pide que el Front mande `X-Jwt-Secret` en cada request; eso permitiría a cualquiera firmar un token con rol `admin`. El secreto vive en la API y el header se ignora si llega.
2. **Contraseñas con bcrypt, no en texto plano.** "Soporte lee la contraseña desde la base" se reemplaza por un reset administrativo. Se documenta porque es un requisito explícito que no se cumple al pie de la letra.
3. **Token con expiración.** El enunciado pide un token que no expire. Se usa `JWT_EXPIRES_IN` (8 h por defecto) para limitar el daño de una filtración: una credencial eterna sobrevive a cualquier copia. Un token vencido se rechaza con 401 igual que uno inválido.
4. **UPC como `CHAR(12)`.** La nota de HU-01 sugiere guardarlo como número; eso borra el cero inicial de `010433218194` y lo hace colisionar con `10433218194`. Se usa texto de 12 dígitos con `CHECK (upc_code ~ '^[0-9]{12}$')` y `UNIQUE`.
5. **El borrado es `DELETE /products/:id`.** La ruta `GET /products/:id/delete` del enunciado no se implementa (404): un borrado por enlace se dispara abriendo una URL, desde cualquier página, contra un usuario autenticado.
6. **Autorización por método HTTP, con roles declarados encima.** `GET` para `admin` y `manager`; `POST`, `PUT`, `PATCH` y `DELETE` sólo para `admin`. La regla vive en un guard global, así que una ruta nueva de escritura queda protegida sin anotarla; además, las cuatro rutas de escritura de productos declaran `@Roles(Role.admin)`, y el guard lee ese decorador primero, de modo que el rol exigido se ve en el controlador y no cambia el valor por defecto.
7. **La auditoría es del servidor.** `date_added` y `updated_date` los asigna PostgreSQL (defaults + triggers) y `added_by`/`modified_by` salen de la sesión autenticada, no del formulario; el `ValidationPipe` descarta esos cuatro campos si llegan en el cuerpo. Es una desviación del criterio 7 de HU-02, que pide aceptar esas fechas y usuarios del formulario; se prioriza que la auditoría no dependa de lo que declare el cliente.
8. **La carga inicial será un comando (`pnpm run load`), no `POST /load`.** Evita un endpoint sin autenticación. No se llama `import` porque `pnpm import` es un comando nativo de pnpm.
9. **Los `.env` no se versionan; las plantillas traen los valores de ejemplo.** El enunciado (§10) pide un `.env` en el repositorio para que el evaluador no configure nada. Se prioriza no versionar credenciales, ni siquiera descartables: los tres `.env.example` (raíz, `api/` y `front/`) ya contienen los valores de ejemplo que coinciden con el `docker-compose.yml`, así que el arranque sigue siendo copiar y levantar, y ninguna clave entra al historial.
10. **`products` no guarda `category_code`.** La categoría se deriva de la subcategoría, así que un producto no puede quedar en una categoría contradictoria.
11. **"Cargar todas las filas tal como vienen" se cumple contabilizándolas, no insertándolas.** HU-01 pide no perder ningún registro; a la vez exige campos obligatorios y UPC único, que nueve filas del archivo incumplen. Se resuelve con dos niveles: las 120 filas quedan en `import_rows` con su motivo, y solo las 109 válidas entran al catálogo. Así no se pierde ni se inventa nada.
12. **El error de login no distingue usuario inexistente de contraseña incorrecta.** El enunciado pide decir cuál de los dos datos falló; un mensaje distinto convierte el login en un oráculo que revela qué cuentas existen. Ambas fallas responden 401 con el mismo texto genérico. Un cuerpo inválido (falta un campo, tipo incorrecto, contraseña de sólo espacios) sí responde 400 con el detalle del DTO, porque ahí no se revela ninguna cuenta.
13. **CORS con lista blanca, no abierto.** El enunciado pide aceptar cualquier origen; con CORS abierto, cualquier página que el usuario visite puede leer respuestas autenticadas de la API desde su navegador. Se aceptan sólo los orígenes declarados en `CORS_ORIGINS` (por defecto `http://localhost:3000`). Para probar desde otro origen, se agrega a esa variable en `api/.env`; no hace falta tocar código.
14. **El login es `POST`, no `GET`.** El enunciado lo define como `GET /auth/login?username=&password=`. Una contraseña en la URL queda en el historial del navegador, en los logs del servidor y en cualquier proxy; se usa `POST /auth/login` con cuerpo JSON y el `GET` responde 404 (la ruta no existe). El mismo criterio se aplica a la credencial: nunca viaja en la URL.
15. **La credencial no se acepta en el cuerpo.** El enunciado pide enviar `token` junto a los datos en las escrituras. El API sólo lee `Authorization: Bearer`, así que ese campo se ignora: una segunda copia de la credencial termina en logs, proxies y capturas del cuerpo, y no aporta nada que la cabecera no resuelva.
16. **El Front ocupa el puerto 3000 y la API el 3001.** El enunciado ubica el API en 3000 y deja el Front en 3000 en sus ejemplos de arranque, así que los dos no pueden convivir. Se prioriza que el evaluador abra la interfaz en `http://localhost:3000` y el API se mueve a 3001 (`PORT` en `api/.env`). Cambiarlos exige tocar `NEXT_PUBLIC_API_URL` y `CORS_ORIGINS`, los dos únicos lugares que los conocen.

