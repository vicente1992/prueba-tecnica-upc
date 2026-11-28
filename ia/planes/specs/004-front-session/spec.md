# Feature Specification: Sesión de usuario en el Front

**Feature Branch**: `004-front-session`

**Created**: 2026-11-27

**Status**: Draft

**Input**: User description: "HU-03 (Front) Sesión de usuario: pantalla de acceso, token en localStorage, logout y permisos por rol"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Iniciar sesión desde la interfaz (Priority: P1)

Una persona abre el sistema, escribe su usuario y contraseña en una pantalla de acceso y entra al área privada. Si se equivoca, recibe un mensaje claro sin que el sistema le confirme si la cuenta existe.

**Why this priority**: sin esto no hay forma de usar el sistema desde el navegador; es el criterio de aceptación 4 de HU-03 y la mitad que falta de su definición de terminado.

**Independent Test**: levantar el Front y la API, entrar con `admin@prueba.local` / `Admin123!` y verificar que se accede al área privada; repetir con una contraseña incorrecta y verificar el rechazo.

**Acceptance Scenarios**:

1. **Given** la pantalla de acceso, **When** se ingresan las credenciales de `admin@prueba.local`, **Then** la persona accede al área privada y la credencial queda guardada en el navegador.
2. **Given** la pantalla de acceso, **When** se ingresan las credenciales de `manager@prueba.local`, **Then** la persona accede al área privada en modo de sólo lectura.
3. **Given** la pantalla de acceso, **When** se ingresa un usuario inexistente o una contraseña incorrecta, **Then** se muestra un mensaje genérico de credenciales inválidas, idéntico en ambos casos.
4. **Given** el formulario con el usuario vacío o la contraseña compuesta sólo por espacios, **When** se intenta enviar, **Then** la petición no sale y se indica qué campo corregir.

---

### User Story 2 - Mantener la sesión y autenticar cada petición (Priority: P1)

Después de entrar, la persona puede recargar la página o navegar dentro del área privada sin volver a escribir sus credenciales, y todas las consultas al servidor viajan autenticadas.

**Why this priority**: una sesión que se pierde al recargar hace inusable un catálogo; es el criterio de aceptación 4 de HU-03 en su segunda mitad.

**Independent Test**: entrar, recargar la página y comprobar que se sigue dentro del área privada; inspeccionar una consulta al servidor y verificar que lleva la credencial.

**Acceptance Scenarios**:

1. **Given** una sesión iniciada, **When** se recarga la página, **Then** la persona sigue en el área privada sin volver a autenticarse.
2. **Given** una sesión iniciada, **When** el Front consulta el servidor, **Then** toda petición lleva la credencial en la cabecera de autorización, sin excepción por método ni por endpoint.
3. **Given** una credencial vencida o manipulada, **When** el servidor responde rechazo, **Then** la credencial se descarta y se vuelve a la pantalla de acceso con un mensaje de sesión vencida.
4. **Given** el navegador sin sesión, **When** se abre directamente una ruta del área privada, **Then** se redirige a la pantalla de acceso y, tras autenticarse, se llega a la ruta pedida.

---

### User Story 3 - Cerrar sesión (Priority: P2)

La persona cierra sesión y el sistema la deja fuera, sin dejar rastro utilizable de la credencial en el navegador.

**Why this priority**: criterio de aceptación 6 de HU-03 y parte de su definición de terminado; sin cierre de sesión una máquina compartida queda abierta.

**Independent Test**: entrar, cerrar sesión y verificar que el área privada deja de ser accesible y que el botón de retroceso no la devuelve.

**Acceptance Scenarios**:

1. **Given** una sesión iniciada, **When** se elige cerrar sesión, **Then** se vuelve a la pantalla de acceso y la credencial guardada desaparece.
2. **Given** una sesión cerrada, **When** se usa el botón de retroceso del navegador, **Then** no se ve contenido del área privada.
3. **Given** dos pestañas con sesión iniciada, **When** se cierra sesión en una, **Then** la otra también queda fuera en su siguiente interacción.

---

### User Story 4 - Ver la interfaz según el rol (Priority: P2)

Un `manager` ve el área privada en modo de sólo lectura; un `admin` ve además las acciones que modifican datos. Si un `manager` fuerza una escritura, el servidor la rechaza y la interfaz lo informa.

**Why this priority**: criterio de aceptación 5 de HU-03; ocultar lo que no se puede hacer evita ofrecer acciones que terminan en error.

**Independent Test**: entrar como `manager` y comprobar que no aparecen acciones de escritura; entrar como `admin` y comprobar que sí aparecen.

**Acceptance Scenarios**:

1. **Given** una sesión de `manager`, **When** se abre el área privada, **Then** no se muestran acciones de creación, edición ni borrado.
2. **Given** una sesión de `admin`, **When** se abre el área privada, **Then** las acciones de escritura están disponibles.
3. **Given** una sesión de `manager`, **When** el servidor responde que la operación no está autorizada, **Then** se muestra un mensaje de permiso insuficiente y no se altera ningún dato.

---

### Edge Cases

- **Credenciales incorrectas**: mensaje genérico, igual para usuario inexistente y contraseña errónea; nunca se indica cuál falló.
- **Campos vacíos o contraseña de sólo espacios**: se valida antes de enviar; el servidor también los rechaza.
- **Envío repetido** (doble clic o Enter sostenido): el formulario se bloquea mientras hay una petición en curso.
- **Servidor caído o sin red**: mensaje de error de conexión, sin limpiar una sesión que sigue siendo válida.
- **Credencial vencida** (8 horas): el rechazo del servidor devuelve a la pantalla de acceso con el motivo.
- **Credencial manipulada en el almacenamiento del navegador**: el servidor la rechaza y el Front la descarta.
- **Rol cambiado en el servidor** mientras la sesión sigue abierta: la interfaz puede seguir mostrando acciones de escritura hasta la siguiente respuesta, que las rechaza con permiso insuficiente y refresca la sesión.
- **Cierre de sesión en otra pestaña**: la sesión termina también en las demás.
- **Acceso directo a una ruta protegida sin sesión**: redirección a la pantalla de acceso recordando el destino.
- **Secreto de firma ausente del cliente**: el Front no lo envía ni lo guarda; si una versión anterior lo hiciera, el servidor lo ignora y la sesión no cambia.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El Front MUST ofrecer una pantalla de acceso con un campo de usuario y uno de contraseña, y un control para enviar.
- **FR-002**: El envío MUST autenticarse contra el endpoint `POST /auth/login` del API con usuario y contraseña en el cuerpo; el Front MUST NOT usar el método `GET` para iniciar sesión.
- **FR-003**: El Front MUST NOT enviar la cabecera `X-Jwt-Secret` ni almacenar el secreto de firma en ninguna forma: ni en el código, ni en variables de entorno, ni en el navegador.
- **FR-004**: Al recibir la credencial, el Front MUST guardarla en el almacenamiento local del navegador bajo una clave única y estable, y MUST NOT guardarla en cookies, en memoria exclusiva ni en la URL.
- **FR-005**: Toda petición posterior al API MUST enviar la credencial en la cabecera `Authorization: Bearer <credencial>`, para cualquier método y cualquier endpoint, sin excepción.
- **FR-006**: El área privada MUST ser inaccesible sin credencial: quien abra una de sus rutas sin sesión MUST ser redirigido a la pantalla de acceso.
- **FR-007**: Cuando el servidor rechace la credencial por inválida o vencida, el Front MUST descartarla y MUST volver a la pantalla de acceso informando que la sesión terminó.
- **FR-008**: El cierre de sesión MUST descartar la credencial guardada y MUST devolver a la pantalla de acceso; el contenido del área privada MUST NOT quedar alcanzable con el historial del navegador.
- **FR-009**: El cierre de sesión MUST propagarse a las demás pestañas abiertas del mismo navegador.
- **FR-010**: El Front MUST leer el rol de la credencial para decidir qué acciones muestra, y MUST tratar esa lectura como una ayuda visual: la autoridad es el servidor, que puede rechazar cualquier operación.
- **FR-011**: Con rol `manager`, el Front MUST NOT mostrar acciones de creación, edición ni borrado; con rol `admin` MUST mostrarlas.
- **FR-012**: El Front MUST mostrar un mensaje de permiso insuficiente cuando el servidor rechace una operación por rol, sin alterar datos y sin ocultar el error.
- **FR-013**: Los errores de autenticación MUST mostrarse en un lenguaje que no permita deducir si una cuenta existe.
- **FR-014**: El formulario MUST validar localmente los campos requeridos y la contraseña compuesta sólo por espacios, y MUST bloquear el envío mientras haya una petición en curso.
- **FR-015**: El Front MUST degradar con un mensaje de error de conexión cuando el API no responda, sin descartar una sesión válida.
- **FR-016**: La dirección del API MUST configurarse por variable pública del Front; el valor por defecto MUST ser `http://localhost:3001`.
- **FR-017**: La pantalla de acceso y el área privada MUST ser utilizables con teclado y lector de pantalla: etiquetas asociadas a cada campo, mensajes de error anunciados y foco visible.
- **FR-018**: El área privada de esta entrega MUST limitarse a la sesión: un destino posterior al acceso que confirme la identidad y el rol. El catálogo de productos es de HU-04.

### Key Entities

- **Sesión**: la credencial emitida por el API, guardada en el navegador, con el usuario y su rol; vence a las 8 horas.
- **Persona autenticada**: el usuario identificado por la sesión, con rol `admin` o `manager`; determina qué acciones se ofrecen.
- **Petición autenticada**: cualquier llamada al API que lleva la credencial en la cabecera de autorización.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Las dos cuentas de prueba inician sesión desde la interfaz; ninguna otra combinación lo consigue.
- **SC-002**: El 100% de las peticiones emitidas por el Front una vez iniciada la sesión llevan la credencial de autorización.
- **SC-003**: Recargar la página en el área privada mantiene la sesión en el 100% de los casos.
- **SC-004**: Cerrar sesión deja el área privada inaccesible de inmediato, incluido el botón de retroceso.
- **SC-005**: Con rol `manager` no aparece ninguna acción de escritura en la interfaz.
- **SC-006**: El acceso con credenciales válidas responde en menos de dos segundos en el entorno local.
- **SC-007**: El Front no contiene el secreto de firma ni envía la cabecera del secreto en ninguna petición.

## Clarifications

### Session 2026-11-27

- Q: ¿Dónde viaja la credencial en las peticiones de escritura? → A: Sólo en la cabecera `Authorization: Bearer`. El enunciado pide además el campo `token` en el cuerpo de las escrituras, pero el servidor sólo lee la cabecera, así que el Front no duplica el valor en el cuerpo: duplicar una credencial multiplica los lugares donde puede quedar registrada. Desviación registrada en `README.md` e `ia/README.md`.
- Q: ¿Qué se muestra al entrar? → A: Un destino que confirma identidad y rol, sin catálogo. El catálogo es HU-04; adelantarlo aquí mezcla dos criterios de aceptación.

## Assumptions

- La API ya expone `POST /auth/login` y protege el resto de las rutas con la cabecera `Authorization: Bearer` (feature `003-user-auth`).
- Las cuentas `admin@prueba.local` / `Admin123!` y `manager@prueba.local` / `Manager123!` existen y se crean con la carga inicial del catálogo.
- El Front se sirve en `http://localhost:3000`, que ya figura en la lista de orígenes permitidos por el API.
- La credencial se guarda en el almacenamiento local del navegador, como pide el enunciado; su exposición a scripts del mismo origen es un riesgo aceptado y registrado.
- El servidor es la única autoridad sobre permisos: la interfaz oculta acciones, no las autoriza.
- El rol se lee de la credencial sin verificarla criptográficamente, porque el servidor vuelve a decidir en cada petición.

## Out of Scope

- El catálogo de productos, sus pantallas y su CRUD (HU-02 y HU-04).
- Registro de usuarios, recuperación de contraseñas y administración de roles.
- Renovación de la credencial antes de que venza; al vencer se vuelve a iniciar sesión.
- Recordar el usuario entre sesiones o "mantener la sesión iniciada" más allá de la vigencia de la credencial.
- Pruebas end-to-end automatizadas del Front: no hay harness instalado y esta entrega no lo incorpora.

## Dependencies

- Feature `003-user-auth`: endpoint de acceso, contrato de la credencial y regla de autorización por método.
- Feature `001-database-setup` y `002-catalog-initial-load`: cuentas de prueba disponibles con su rol.
