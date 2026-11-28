# Feature Specification: Autenticación y permisos por rol

**Feature Branch**: `003-user-auth`

**Created**: 2026-11-27

**Status**: Draft

**Input**: User description: "HU-03 autenticación: login con JWT HS256, logout y permisos diferenciados entre admin y manager"

## Clarifications

### Session 2026-11-27

- Q: ¿Qué detalle debe dar el error de inicio de sesión cuando el usuario no existe o la contraseña es incorrecta? → A: Un único mensaje genérico de credenciales inválidas, idéntico en ambos casos; el enunciado pedía distinguirlos y esta entrega se desvía a propósito para no revelar qué usuarios existen.
- Q: ¿Quién aporta el secreto que firma la credencial? → A: Solo la API: lo toma de su propia configuración y la cabecera `X-Jwt-Secret` se acepta pero se ignora.
- Q: ¿La credencial expira? → A: Sí, expira según la configuración del servidor (8 horas por defecto); el enunciado pedía que no expirara y esta entrega se desvía a propósito para que una credencial robada no sirva para siempre.
- Q: ¿Dónde guarda el cliente la credencial? → A: Solo en el almacenamiento local del navegador; no hay secreto en el cliente ni en variables de entorno, y la credencial nunca se guarda en una.
- Q: ¿Dónde viaja la credencial en las escrituras? → A: Sólo en `Authorization: Bearer`. El enunciado pide además el campo `token` en el cuerpo; el servidor lo ignora porque una segunda copia de la credencial termina en logs, proxies y capturas del cuerpo. La desviación se registra en `README.md` (punto 15) e `ia/README.md`.
- Q: ¿Con qué método HTTP se inicia sesión? → A: Con `POST` y usuario/contraseña en el cuerpo JSON. El enunciado lo define como `GET` con query string; esta entrega se desvía a propósito porque una contraseña en la URL queda registrada en el navegador, en los logs y en cualquier intermediario. El `GET` responde 404 y la desviación se registra en `README.md` e `ia/README.md`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Iniciar sesión y recibir una credencial válida (Priority: P1)

Como dueño del catálogo, quiero que solo usuarios autenticados puedan acceder al sistema, para proteger la información del negocio.

**Why this priority**: sin credencial no se puede consultar ni administrar nada. Es la puerta de entrada de todo el sistema y el requisito que habilita HU-02 y HU-04.

**Independent Test**: con las cuentas sembradas, iniciar sesión devuelve una credencial utilizable; con un usuario inexistente y con una contraseña incorrecta devuelve el mismo rechazo genérico, sin permitir deducir cuál de los dos datos falló. Se prueba con las dos cuentas y con ambos casos de falla.

**Acceptance Scenarios**:

1. **Given** el usuario `admin@prueba.local` con su contraseña correcta, **When** inicia sesión, **Then** recibe una credencial con la que puede consultar el catálogo.
2. **Given** el usuario `manager@prueba.local` con su contraseña correcta, **When** inicia sesión, **Then** recibe una credencial que lo identifica como parte del rol de consulta.
3. **Given** un usuario que no existe, **When** intenta iniciar sesión, **Then** recibe el rechazo genérico de credenciales inválidas.
4. **Given** un usuario existente con contraseña incorrecta, **When** intenta iniciar sesión, **Then** recibe exactamente el mismo rechazo genérico que en el caso anterior, sin ninguna diferencia de mensaje ni de tiempo perceptible de respuesta.
5. **Given** una petición de login que trae la cabecera `X-Jwt-Secret` con cualquier valor, **When** se procesa con credenciales correctas, **Then** el resultado es el mismo que sin la cabecera: la API no depende de ese valor.

---

### User Story 2 - Proteger los recursos del catálogo (Priority: P1)

Como dueño del catálogo, quiero que toda consulta exija una credencial válida, para que nadie sin sesión vea la información del negocio.

**Why this priority**: una credencial que no protege nada no cumple su función. Es la mitad del valor de HU-03 y el cimiento sobre el que HU-02 expone el CRUD.

**Independent Test**: llamar a la consulta de productos sin credencial, con una credencial manipulada y con una credencial firmada con otro secreto; las tres deben ser rechazadas.

**Acceptance Scenarios**:

1. **Given** una petición al catálogo sin credencial, **When** se procesa, **Then** se rechaza con 401 y no se devuelve ningún dato.
2. **Given** una credencial manipulada o firmada con un secreto distinto, **When** se usa, **Then** se rechaza con 401.
3. **Given** una credencial válida en la consulta, **When** se pide el catálogo, **Then** se devuelve la información solicitada.

---

### User Story 3 - Permisos diferenciados entre administración y consulta (Priority: P2)

Como manager, quiero ver los productos del catálogo, para revisar la información sin riesgo de modificarla por error.

**Why this priority**: el rol de consulta es la razón por la que el sistema distingue usuarios. Sin esta separación, cualquier sesión podría borrar el catálogo.

**Independent Test**: con la sesión de consulta intentar crear, editar y eliminar; los tres intentos deben rechazarse. Con la sesión de administración, las tres deben permitirse.

**Acceptance Scenarios**:

1. **Given** una sesión de consulta, **When** intenta crear un producto, **Then** recibe 403 y el catálogo no cambia.
2. **Given** una sesión de consulta, **When** intenta editar o eliminar un producto, **Then** recibe 403 y el catálogo no cambia.
3. **Given** una sesión de administración, **When** consulta, crea, edita o elimina, **Then** la operación se permite.
4. **Given** el rol declarado en la credencial, **When** se autoriza una operación, **Then** el rol que decide es el registrado para ese usuario, no un valor que el cliente pueda alterar.

---

### User Story 4 - Mantener la sesión entre recargas y cerrar sesión (Priority: P2)

Como usuario autenticado, quiero conservar mi sesión al recargar y poder cerrarla, para no volver a escribir la contraseña en cada pantalla y para salir cuando termino.

**Why this priority**: sin persistencia, cada recarga expulsa al usuario; sin cierre de sesión, la credencial queda viva en un equipo compartido.

**Independent Test**: iniciar sesión, recargar la pantalla y comprobar que la sesión sigue activa; luego cerrar sesión y comprobar que el acceso al catálogo queda bloqueado.

**Acceptance Scenarios**:

1. **Given** una sesión iniciada en el navegador, **When** se recarga la pantalla, **Then** la sesión continúa activa sin pedir credenciales otra vez.
2. **Given** una sesión iniciada, **When** se cierra sesión, **Then** la credencial se descarta y se vuelve a la pantalla de acceso.
3. **Given** una sesión cerrada, **When** se intenta volver al catálogo con el historial del navegador, **Then** la aplicación exige iniciar sesión de nuevo.

---

### Edge Cases

- Credencial enviada además en el cuerpo o en la consulta: se ignora. Sólo cuenta la cabecera `Authorization: Bearer`; sin ella la operación responde 401 aunque el cuerpo traiga un `token` válido.
- Credencial de un usuario que fue eliminado o cambió de rol después de emitirse: el rol vigente es el de la base, no el de la credencial.
- Rol desconocido dentro de una credencial por lo demás válida: se rechaza con 401.
- Cabecera `X-Jwt-Secret` presente, ausente o con un valor arbitrario: no cambia el resultado; la API firma con su propio secreto y no lee esa cabecera.
- Credencial firmada con un secreto distinto del que usa la API: no se valida y se responde 401.
- Contraseña vacía o usuario vacío en el login: se rechaza con 401, sin revelar si el usuario existe.
- Usuario inexistente y contraseña incorrecta: la respuesta es idéntica en ambos casos (mismo código, mismo mensaje) para no convertir el inicio de sesión en un buscador de usuarios. Es una desviación deliberada del enunciado, registrada en `README.md` e `ia/README.md`.
- Intento de escritura desde una sesión de consulta usando cualquier método distinto de `GET` —incluido `DELETE`—: se rechaza con 403 igual que el resto de escrituras. La ruta de borrado por enlace no existe: un borrado hecho con `GET` sería un enlace que cualquiera puede disparar.
- Petición desde un origen que no está en la lista permitida: se rechaza el preflight y el navegador no ejecuta la petición; el origen del Front configurado sí se acepta. Es una desviación deliberada del enunciado, que pedía aceptar cualquier origen.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE permitir iniciar sesión enviando usuario y contraseña en el cuerpo JSON de una petición `POST /auth/login`. Ningún dato de acceso viaja en la URL.
- **FR-002**: El secreto que firma y valida la credencial DEBE vivir solo en la configuración de la API. La cabecera `X-Jwt-Secret` que menciona el contrato se acepta pero se ignora, y el inicio de sesión NO DEBE depender de ella.
- **FR-003**: Un inicio de sesión correcto DEBE devolver `{ accessToken }`.
- **FR-004**: La credencial DEBE estar firmada con HMAC-SHA256 usando el secreto de la configuración de la API e incluir el rol del usuario.
- **FR-005**: La credencial DEBE expirar transcurrido el plazo configurado en el servidor (8 horas por defecto). Una credencial vencida se trata como inválida: la petición responde 401 y no devuelve datos del catálogo.
- **FR-006**: Con credenciales incorrectas —usuario inexistente o contraseña equivocada— el sistema DEBE responder 401 con un mensaje genérico e idéntico de credenciales inválidas, sin revelar cuál de los datos falló ni si el usuario existe.
- **FR-007**: Toda petición a productos y categorías DEBE exigir una credencial válida. Sin credencial o con una inválida, la respuesta DEBE ser 401 y no DEBE incluir datos del catálogo.
- **FR-008**: En las consultas, la credencial DEBE viajar en la cabecera `Authorization: Bearer`.
- **FR-009**: La credencial DEBE viajar sólo en la cabecera `Authorization: Bearer`, en cualquier método y endpoint. El campo `token` en el cuerpo que pide el enunciado NO se lee: el servidor lo ignora si llega.
- **FR-010**: El rol de administración DEBE poder consultar, crear, editar y eliminar. El rol de consulta DEBE poder únicamente consultar: toda petición cuyo método no sea `GET` DEBE responder 403 sin alterar el catálogo. El borrado es `DELETE /products/:id`; un borrado por enlace con `GET` no existe.
- **FR-011**: La autorización DEBE resolverse contra el rol registrado para el usuario, no contra un valor que el cliente pueda declarar por su cuenta.
- **FR-012**: La credencial DEBE validarse con el secreto de la configuración de la API; una credencial firmada con cualquier otro secreto se considera inválida y la petición responde 401.
- **FR-013**: Las contraseñas DEBEN compararse contra el valor almacenado por el sistema; en ningún caso la contraseña en texto plano se guarda ni se devuelve.
- **FR-014**: El cliente DEBE conservar la credencial en el almacenamiento local del navegador y enviarla en cada petición. No DEBE contener ni enviar el secreto de firma, y la credencial NUNCA se guarda en variables de entorno.
- **FR-015**: Cerrar sesión DEBE descartar la credencial y devolver al usuario a la pantalla de acceso.
- **FR-016**: El sistema DEBE aceptar peticiones solo desde los orígenes de una lista blanca configurable (`CORS_ORIGINS`, por defecto el origen del Front en `http://localhost:3000`). Un origen fuera de la lista no recibe permiso de CORS.
- **FR-017**: Los errores de autenticación y autorización DEBEN explicar el motivo al usuario sin exponer el hash almacenado ni datos internos del usuario.

### Key Entities

- **Usuario**: cuenta con identificador de acceso único, contraseña almacenada de forma irreversible, rol y fecha de creación. Los dos usuarios del sistema son `admin@prueba.local` (administración) y `manager@prueba.local` (consulta).
- **Credencial**: prueba de identidad emitida tras un inicio de sesión correcto. Identifica al usuario, declara su rol y expira a las 8 horas.
- **Sesión**: en el cliente, la credencial conservada en el almacenamiento local del navegador y enviada en cada petición; el secreto de firma no forma parte de la sesión del cliente.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Las dos cuentas del sistema inician sesión con sus credenciales y obtienen una credencial utilizable; ninguna otra combinación lo consigue.
- **SC-002**: El 100 % de las peticiones a productos y categorías sin credencial válida son rechazadas con 401 y sin datos del catálogo.
- **SC-003**: El 100 % de los intentos de escritura desde una sesión de consulta son rechazados con 403 y no modifican el catálogo.
- **SC-004**: La credencial emitida conserva el rol del usuario y sigue siendo válida después de recargar la pantalla del cliente.
- **SC-005**: Cerrar sesión deja el catálogo inaccesible hasta que se vuelva a iniciar sesión.
- **SC-006**: Un inicio de sesión correcto responde en menos de un segundo en el entorno de desarrollo local.

## Assumptions

- Las dos cuentas ya existen con contraseña almacenada de forma irreversible, creadas por la carga inicial del catálogo.
- El enunciado supone que el secreto lo envía el cliente y que la credencial no expira. Aquí el secreto vive solo en la API y la cabecera `X-Jwt-Secret` se ignora: si el cliente lo enviara, cualquiera con acceso al código del Front podría firmar una credencial con rol `admin`, y el valor ya está versionado en `api/.env`, así que rechazarlo no protegería nada. La expiración también se desvía: la credencial vence a las 8 horas. Ambas desviaciones se registran en `README.md` e `ia/README.md`.
- El enunciado pide que el error distinga "usuario inexistente" de "contraseña incorrecta". Esta entrega se desvía a propósito: ambas fallas responden lo mismo, porque un mensaje distinto convierte el login en un oráculo de qué cuentas existen. La desviación se registra en `README.md` ("Supuestos y decisiones") e `ia/README.md`.
- Esta entrega cubre el comportamiento del servidor y el contrato de sesión que el cliente debe respetar. Las pantallas de acceso y cierre de sesión pertenecen a la entrega del Front, que aún no existe; HU-03 queda completa cuando esas pantallas estén construidas sobre este contrato.
- La autorización se decide por el método HTTP y el rol del usuario: `GET` para ambos roles, cualquier otro método sólo para `admin`. La ruta de borrado por enlace del contrato no se implementa, porque un `GET` que borra es un enlace que se puede disparar desde cualquier página.
- No se administran usuarios ni roles desde el sistema: las cuentas son las que crea la carga inicial.

## Out of Scope

- Registro de usuarios, recuperación de contraseñas y administración de roles.
- Renovación o revocación de credenciales antes de cerrar sesión.
- El CRUD de productos y las pantallas del catálogo (HU-02 y HU-04).
- Restricción de orígenes por lista blanca: el enunciado pide aceptar cualquier origen, pero esta entrega limita los orígenes a una lista configurable. Un CORS abierto permite que cualquier página lea respuestas autenticadas desde el navegador de la víctima; la lista se ajusta por configuración, así que el evaluador puede agregar su origen sin tocar código. Es una desviación deliberada, registrada en `README.md` e `ia/README.md`.

## Dependencies

- Feature `001-database-setup`: tabla de usuarios y contraseñas almacenadas de forma irreversible.
- Feature `002-catalog-initial-load`: creación idempotente de las dos cuentas al cargar el catálogo.
