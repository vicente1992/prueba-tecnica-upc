# Uso de inteligencia artificial en esta prueba

Este documento registra qué herramientas de IA se usaron, para qué, y qué se hizo con lo que produjeron.

## Herramientas

| Herramienta | Modelo | Uso |
|---|---|---|
| OpenCode | DeepSeek V4.1 Flash | Creación de `AGENTS.md`, configuración de Spec Kit, auditoría del enunciado y del plan contra el CSV real y el stack instalado, redacción de la documentación de `ia/` |
| Spec Kit (`specify-cli` 1.4.5) | — | Flujo de especificación: constitución del proyecto y, a partir de ella, especificaciones por historia de usuario |

La IA también escribió código de la aplicación, siempre bajo decisiones del desarrollador registradas en este README y en `ia/prompts/`: el esquema y las migraciones de Prisma, la carga inicial del catálogo, la autenticación con JWT y la sesión del Front. Cada feature conserva su especificación en `ia/planes/specs/` y sus desviaciones en el README raíz.

## Estructura

```
ia/
  README.md              # este archivo: herramientas, criterio y qué se aceptó o descartó
  prompts/               # prompts utilizados, con el resultado y la decisión tomada
  planes/                # planes aprobados y especificaciones de Spec Kit
    plan-repositorios.md # plan aprobado del refactor a repositorios inyectables
    specs/NNN-slug/      # spec, plan, tasks, contratos e investigación por feature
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
| "Guard por rol `@Roles('admin')`" | Aplicado por verbo HTTP, un manager podría borrar usando `GET /products/:id/delete`, que el propio enunciado define como GET | La autorización arranca en un guard global (`WriteAccessGuard`) que separa lectura de escritura por el método HTTP: el **manager solo accede a los endpoints `GET`** y **el `admin` accede a todos**. El decorador `@Roles(Role.admin)` se sumó después, por decisión del autor, como capa que **estrecha** una ruta concreta: el guard lee primero los roles declarados y, si no hay, aplica la regla del método, así que una ruta de escritura nueva sigue protegida aunque nadie la anote |
| "`DELETE /products/:id`" sin más | El enunciado define el borrado como `GET /products/:id/delete`, así que se evaluó conservar esa ruta como compatibilidad exigiendo `Authorization: Bearer` | Se descartó: un enlace que borra se puede disparar desde cualquier página. El borrado es sólo `DELETE /products/:id` y `GET /products/:id/delete` responde `404`, como documenta la desviación 5 del README |
| "El `.env` no se versiona; se versiona su plantilla" | El enunciado pide el `.env` dentro del repositorio y los valores son descartables, así que la plantilla obligaba al evaluador a un paso extra sin proteger nada real | Se versionaron los tres `.env` el 2026-11-27 y el autor revirtió la decisión el mismo día: se sacaron del repositorio y los `.env.example` quedan con los valores de ejemplo, para que ninguna credencial entre al historial. Es la desviación 9 del README |

### Descartado

- **`GET /auth/login` como alias de `POST`.** Se evaluó conservarlo mientras el tiempo lo permitiera, para no perder puntos si el evaluador prueba el contrato literal. Se descartó: el usuario y la contraseña viajarían en la URL, donde quedan en logs e historial. El login es sólo `POST /auth/login` y la ruta `GET` responde `404`, como documenta la desviación 14 del README.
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
- las pruebas HTTP con `@nestjs/testing` quedan como decisión pendiente (Node 24.9+, migrar `api/` a ESM completo, o Vitest). Está anotado en el README y en `ia/planes/specs/001-database-setup/tasks.md`.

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
| La credencial viaja sólo en `Authorization: Bearer`; el campo `token` del cuerpo se ignora (decisión del autor) | El enunciado pide mandar `token` junto a los datos en las escrituras. Una segunda copia de la credencial termina en logs, en proxies y en capturas del cuerpo, y no aporta nada que la cabecera no resuelva. Es una desviación deliberada del contrato, registrada como punto 15 de `README.md` | Aceptar el `token` del cuerpo en las escrituras: se descartó porque multiplica los lugares donde la credencial puede quedar registrada sin habilitar ningún caso de uso nuevo |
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
| `UsersRepository` con `findByUsername` y `findById` de selección acotada (2026-11-27) | El login necesita el hash para comparar, pero la verificación del token en cada petición no: `findById` selecciona sólo `{ id, username, role }` y deja de traer el hash a memoria | Mantener `PrismaService` en `AuthService` y en el provider: dos accesos a la misma tabla y el hash cargado en cada request autenticada |

### Alcance del Front en HU-03

La entrega del servidor no cubre las pantallas: la feature `004-front-session` las especifica (acceso, sesión en `localStorage`, cierre y permisos por rol). HU-03 queda completa cuando esa entrega exista; hasta entonces el criterio de aceptación 4 y la mitad de su definición de terminado están pendientes.

## Decisiones de la feature `004-front-session`

| Decisión | Motivo | Alternativa descartada |
|---|---|---|
| La protección de rutas es un componente cliente (`SessionGuard`), no `middleware` | El servidor no puede leer `localStorage`; un `middleware` sólo vería una cookie, y la credencial no va en cookies (`spec.md` FR-004) | `middleware` con la credencial en cookie: cambia el contrato de la sesión y agrega un canal que el enunciado no pide |
| Un único módulo (`lib/session.ts`) toca `localStorage` | Un solo lugar decide cómo se guarda, se lee y se descarta; ningún componente puede dejar un token muerto | Acceso directo desde cada componente: cada pantalla repetiría el parseo y el manejo del token ilegible |
| El `401` se maneja en `authorizedFetch`, antes de que el componente vea la respuesta | Si cada pantalla lo comprueba, alguna lo va a olvidar y quedará un token inválido en el almacenamiento | Que cada llamador inspeccione el status: repetido y fácil de omitir |
| `?next=` se valida (empieza con `/` y no con `//`) | Sin esa comprobación el login es un redirector abierto hacia cualquier dominio | Redirigir al valor recibido: una línea menos y un agujero real |
| El rol del token es ayuda visual; la autoridad sigue en el servidor | La firma no se verifica en el cliente y no hace falta: la API decide en cada petición (`spec.md` FR-010) | Derivar permisos del token y ocultar funcionalidad como si fuera control de acceso |
| El cierre de sesión se propaga con el evento `storage` más un evento propio | `localStorage` no avisa a la misma pestaña y sí a las demás; con los dos eventos el estado converge sin recargar | Recargar la página al cerrar: pierde el estado del resto de la interfaz |
| El Front queda en 3000 y la API en 3001 (decisión del autor) | El enunciado usa 3000 para el API, pero el autor quiere la interfaz en 3000; los dos procesos no pueden compartir puerto. El API se mueve a 3001 y el cambio queda concentrado en `PORT`, `CORS_ORIGINS` y `NEXT_PUBLIC_API_URL` | Mantener el API en 3000 y pedirle al evaluador que abra el Front en 3000 con otro puerto para el API: obliga a recordar una bandera al arrancar y contradice el pedido |
| Toda la lógica de una pantalla vive en un **custom hook** (`front/hooks/`), no en el componente (decisión del autor) | Los hooks de sesión son `use-login-form` (formulario), `use-session-guard` (resolución de sesión y redirección), `use-login-page` (decisión de `?next=`) y `use-app-header` (sesión del encabezado y cierre); `use-session-summary` y `use-home-redirect` desaparecieron junto con la pantalla `/panel` (2026-11-27). Los componentes y las páginas sólo pintan, así que se leen de un tirón y el formulario de productos de HU-02 reutiliza el molde | Dejar `useForm`, los efectos y las redirecciones dentro de cada componente: funciona con una pantalla, pero el archivo mezcla la mecánica con el marcado y crece hasta que nadie lo lee completo |
| `react-hook-form` para todos los formularios del Front (decisión del autor) | Centraliza validación, estado de envío y foco del primer campo inválido; con `useState` por campo la validación se duplica en cada formulario nuevo y el foco se resuelve a mano | Escribir la validación a mano con `useState` y `useRef` (lo que hacía la primera versión del formulario de acceso): menos dependencias, pero cada formulario repite el mismo código y se desincroniza |
| No se agregó un runner de pruebas al Front | La especificación no lo pide y el gate estático (`lint`, `tsc`, `build`) más los escenarios manuales cubren lo verificable aquí | Sumar Vitest o Playwright: otra decisión de infraestructura, no un detalle de esta feature |
| El encabezado con usuario, rol y **Cerrar sesión** se monta en el layout raíz, y `/` redirige al listado de productos (decisión del autor, 2026-11-27) | El cierre de sesión vivía dentro de una sola pantalla (`/panel`) y el pedido fue tenerlo en todas. Montarlo en `layout.tsx` lo saca de cada página, deja un único lugar donde se resuelve la sesión visible y elimina `/panel` como paso intermedio hacia el catálogo | Mantener `/panel` como inicio y repetir el bloque de sesión en cada pantalla: dos fuentes para el mismo dato y un clic de más para llegar al listado |
| `/` resuelve con un `redirect('/products')` del servidor, no con un hook cliente | El destino no depende de la sesión: la guarda de `/products` ya decide entre el catálogo y el login, así que el hook sólo agregaba un parpadeo de «Cargando…» | Conservar `use-home-redirect`: mantiene una decisión de navegación en el navegador cuando el servidor la puede tomar sin consultar estado |

## Decisiones de la feature `005-product-catalog-query`

| Decisión | Motivo | Alternativa descartada |
|---|---|---|
| La capa de consultas sigue en `catalog/queries` y la superficie HTTP en `products/` *(ubicación reemplazada el 2026-11-27 por `ProductsRepository` y `CategoriesRepository`; el límite datos/HTTP es el mismo — ver `ia/prompts/07-repositorio-de-catalogo.md`)* | Las consultas ya estaban probadas desde la carga inicial; el módulo nuevo sólo compone controlador y servicio | Duplicar las consultas dentro de `products/`: dos versiones del mismo `select` que se desincronizan |
| Respuesta cruda: arreglo en la lista y objeto en el detalle, sin sobre `{ data }` | Es lo que el contrato de `ia/planes/specs/005-product-catalog-query/contracts/products-api.md` documenta y lo que el Front valida campo por campo | Sobre uniforme: una capa más de desempaquetado sin información nueva |
| La lista incluye `id` aunque no sea una columna visible | Es la única forma estable de enlazar al detalle (`/products/:id`); el UPC es un dato del negocio y puede cambiar | Enlazar por `upcCode`: obliga a otra consulta y rompe el enlace si el UPC se corrige |
| Orden por `id` ascendente | Refleja el orden de carga y no cambia cuando se edita un producto | Orden por UPC: agrupa por código, no por llegada, y mezcla categorías |
| Un único `404 PRODUCT_NOT_FOUND` para id inexistente, no numérico, decimal, negativo o vacío | No hay motivo para que un cliente distinga entre esas causas; un 400 sólo para el formato le dice al consumidor que hubo un dato, no un producto ausente | `400` para formato y `404` para ausencia: dos contratos que el Front tendría que distinguir sin ganar nada |
| El `404` se arma con `NotFoundException` y un cuerpo propio, sin tocar el filtro global | El filtro deja pasar el cuerpo de cualquier `HttpException` que no sea 401/403; el mensaje y el `errorCode` quedan en `common/error-bodies.ts` junto a los demás | Un `catch` en el filtro por `errorCode`: más superficie para un caso que ya funciona |
| Fechas ISO 8601 UTC en el API y formato local en el navegador | El servidor no adivina la zona del usuario y el navegador la conoce; el render ocurre después del fetch, así que no hay desajuste de hidratación | Enviar fechas ya formateadas: obliga al servidor a elegir un idioma y una zona |
| El Front suma el código `not-found` en vez de mostrar el error genérico | Hoy `classifyResponse` devuelve `null` para un 404 y el cliente lo convierte en "el servidor falló", que es mentira | Reusar `server-error`: un producto inexistente se ve como una caída del API |
| Dos hooks (`use-products-list`, `use-product-detail`) y tres componentes de presentación | Mantiene la regla del repositorio: la página decide qué pintar, el hook resuelve los estados y el componente no conoce `fetch` | Un único hook con banderas: termina con cuatro `useState` que se pueden combinar de formas imposibles |
| `SessionGuard` redirige con la ruta actual leída de `window.location` | `usePathname()` obliga a envolver el árbol en `<Suspense>` con `cacheComponents` y rompe el prerender; la guarda ya vive en un efecto de cliente porque la sesión está en `localStorage` | `<Suspense>` alrededor de cada pantalla: ceremonia extra para una ruta que el navegador ya conoce |
| La guarda de autorización no se toca | Ya distingue lectura de escritura por método y está probada desde la feature 003; agregar rutas de escritura queda para HU-02 | Duplicar comprobaciones de rol en el controlador de productos |
| El criterio 4 de HU-04 queda diferido a HU-02 | Hoy no existen rutas de escritura de productos: `POST /products` responde `404`. La guarda ya cubre el `403` y lo hará sin cambios cuando HU-02 registre esas rutas | Inventar rutas de escritura en esta feature: adelanta HU-02 y mezcla lectura con mutación en una story de sólo consulta |
| El formato del `:id` se valida en un **pipe** (`ProductIdPipe`) atado al parámetro, no dentro del servicio | El servicio recibe un `number` y sólo decide si el producto existe; la entrada se valida en el borde, junto al resto de los parámetros HTTP, y el pipe se prueba aislado sin base. El `404` con `PRODUCT_NOT_FOUND_BODY` se conserva porque el pipe lanza la misma excepción que antes lanzaba el servicio | Convertir en el controlador o dentro del servicio: la regla queda mezclada con la consulta y se repite en cada ruta que reciba un id |

## Decisiones de la feature `006-product-crud`

| Decisión | Motivo | Alternativa descartada |
|---|---|---|
| La escritura vive en `catalog/writes` y la superficie HTTP sigue en `products/` *(reemplazada el 2026-11-27 por `ProductsRepository`; el límite es el mismo)* | Repite la división de la feature 005: la capa de datos se prueba sin HTTP y el controlador sólo traduce | Escribir Prisma dentro del servicio: la regla de pertenencia y el pre-chequeo de UPC quedan pegados al transporte |
| El cuerpo usa `subCategoryCode` (nombre del enunciado) y la respuesta `subcategoryCode` (nombre de la feature 005) | Cambiar la respuesta rompía el contrato que el Front ya valida campo por campo; cambiar el cuerpo se alejaba del enunciado | Renombrar los dos lados: obliga a tocar el listado y el detalle ya entregados sin ganar nada |
| Un solo `ProductWriteDto` para `POST`, `PUT` y `PATCH`, con `PUT` y `PATCH` equivalentes | `PUT` y `PATCH` reciben el mismo cuerpo completo; dos DTO distintos sugieren una semántica parcial que no existe | `PATCH` parcial: obliga a fusionar el producto actual antes de validar la combinación categoría/subcategoría |
| UPC duplicado: pre-chequeo legible y, además, traducción de `P2002` a `409` | El pre-chequeo da un mensaje claro en el caso normal; el unique de la base sigue siendo la autoridad ante dos escrituras simultáneas | Confiar sólo en el pre-chequeo: dos requests concurrentes pasan las dos y una termina en `500` |
| El pre-chequeo de UPC del Front es sólo una ayuda | La lista ya cargada permite avisar antes de enviar, pero un cliente puede saltarlo; el servidor decide siempre | Bloquear en el Front: la regla quedaría donde no se puede garantizar |
| Auditoría del servidor: fechas por la base y usuarios tomados de la sesión; el cuerpo los ignora | Es la desviación ya registrada en el README raíz (punto 7): el cliente no dicta cuándo ni quién modificó | Aceptar `dateAdded`, `updatedDate`, `addedBy` y `modifiedBy` del formulario: el criterio 7 del enunciado, descartado por seguridad de la auditoría |
| Sin migración | El esquema ya tiene `upc_code CHAR(12)` con `UNIQUE` y `CHECK`, la FK a subcategoría y las columnas de auditoría con triggers | Una migración vacía: ruido en el historial |
| La lectura de categorías es un módulo aparte (`categories/`) que reutiliza las consultas existentes | Las consultas ya estaban probadas desde la carga inicial; sólo faltaba exponerlas, y su CRUD queda fuera de alcance | CRUD de categorías: el enunciado no lo pide y agranda la feature |
| `GET /categories/:code/subcategories` con código inexistente devuelve `[]` | El formulario necesita una lista, no un error: sin subcategorías la selección queda vacía y el `400` aparece al guardar | `404` para código inexistente: el formulario tendría que tratar un vacío como falla |
| El borrado usa `DELETE /products/:id` con `204`, y `GET /products/:id/delete` sigue en `404` | Es la desviación 5 del README: un enlace que borra se dispara desde cualquier página | Implementar también la ruta `GET`: dos formas de borrar, una insegura |
| El modal usa el `<dialog>` nativo con `showModal()` | Foco atrapado, capa superior y cierre con `Esc` sin una dependencia nueva; `Esc` no guarda | Una librería de modales: peso y comportamiento propio para un diálogo simple |
| El formulario usa `react-hook-form` y un hook con la lógica (`use-product-form`) | Regla del repositorio: todo formulario usa RHF y ningún componente concentra la lógica; el componente sólo pinta | `useState` por campo: validación y estado duplicados a mano |
| Al cambiar la categoría se limpia la subcategoría y se recarga su lista, descartando respuestas viejas | Evita guardar una combinación incoherente y una respuesta lenta de la categoría anterior pisando la nueva | Mantener la subcategoría elegida: el `400 INVALID_CATEGORY_COMBINATION` aparecería sólo al guardar |
| El Front agrega el código `conflict` para el `409` | Sin él, un UPC repetido se mostraba como "el servidor falló"; ahora el mensaje se ata al campo UPC | Reusar `validation`: pierde el mensaje específico del duplicado |
| Tras crear, editar o borrar se vuelve a pedir `GET /products` | La lista siempre refleja el catálogo real sin lógica de actualización optimista que pueda mentir | Actualizar el estado local: dos fuentes de verdad para la misma fila |
| No se agregó un runner de pruebas al Front | Sigue la decisión de la feature 004: gate estático (`lint`, `tsc`, `build`) y escenarios manuales del quickstart; los escenarios de navegador necesitan ojos humanos | Sumar Playwright: otra decisión de infraestructura, fuera de esta feature |
| El acceso a datos pasa a repositorios inyectables: `ProductsRepository` y `CategoriesRepository`, exportados por `CatalogModule` (2026-11-27) | El corte es por agregado, no por tabla: `Product` tiene escritura y auditoría, `Category`/`Subcategory` son datos de referencia de sólo lectura. Los servicios dejan de inyectar `PrismaService`, así que el límite se ve en el constructor. Ver `ia/prompts/07-repositorio-de-catalogo.md` | Un único `CatalogRepository` para todo el catálogo: le daba a `CategoriesService` seis métodos de productos que nunca usa. Un repositorio por tabla: clases de dos métodos que se llaman entre sí |
| El repositorio lanza errores de dominio y el servicio traduce a HTTP (2026-11-27) | Los e2e y el cargador usan el repositorio sin arrastrar `@nestjs/common`; la traducción queda en un solo lugar (`WRITE_EXCEPTIONS`) | Lanzar `NotFoundException`/`ConflictException` desde el repositorio: acopla la capa de datos al transporte |
| `updateProduct` abre su propia `$transaction` (2026-11-27) | Cinco statements secuenciales —existencia, pertenencia, UPC, actualización y relectura— dejaban una ventana en la que dos ediciones concurrentes se intercalan | Transaccionar en el servicio: el repositorio dejaría de ser dueño de su unidad de trabajo |
| La fecha de modificación la escribe la base, no el repositorio (2026-11-27) | El trigger `products_set_updated_date` ya la fuerza; el `new Date()` del repositorio era peso muerto y contradecía la propiedad de las fechas registrada en esta feature | Enviar `updatedDate` desde el repositorio: reloj de la aplicación conviviendo con el de la base |

## Extra HU-E2 — Endpoint de salud

| Decisión | Motivo | Alternativa descartada |
|---|---|---|
| `GET /health` público, con `SELECT 1` y `503` cuando la base no responde (2026-11-27) | Es la sonda que pide la HU-E2 y cuesta una consulta; el cuerpo distingue el API encendido de la base caída, que es lo que un healthcheck necesita saber | `@nestjs/terminus`: una dependencia nueva para una consulta que cabe en cinco líneas |
| El servicio `api` no se agregó a `docker-compose.yml` (2026-11-27) | No hay Dockerfile y el README levanta el API con `pnpm start:dev`; el compose sólo provee PostgreSQL. La ruta queda lista para colgarle un healthcheck a cualquier orquestador | Construir una imagen y mover el arranque al compose: cambia el flujo documentado y duplica la instalación de dependencias |
