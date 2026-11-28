# Feature Specification: Gestión de productos (CRUD)

**Feature Branch**: `006-product-crud`

**Created**: 2026-11-27

**Status**: Draft

**Input**: User description: "HU-02 · Gestión de productos (CRUD) backend y front, el formualrio que de creacion de produtos que sea una modaly este en la misma pantalla de lsitar prooductos"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Registrar un producto sin salir del listado (Priority: P1)

Una persona con rol `admin` entra a la pantalla de productos, activa "Nuevo producto" y completa el formulario dentro de una ventana modal que se abre sobre el listado. Elige Categoría y Subcategoría de listas con los valores existentes, guarda, y la ventana se cierra mostrando una confirmación: el producto nuevo ya aparece en la tabla que estaba detrás, sin navegar a otra pantalla ni recargar a mano.

**Why this priority**: es el corazón de HU-02 —criterios de aceptación 4, 5, 6 y 7— y la razón de negocio declarada de la historia: operar el catálogo día a día sin depender del equipo técnico. Es además la restricción explícita de esta entrega: el formulario de creación es una modal en la misma pantalla de listado, no una página aparte. Sin esto no hay CRUD, solo consulta.

**Independent Test**: con sesión `admin` y el catálogo cargado, abrir la pantalla de productos, crear un producto desde la modal con datos válidos, y verificar que la fila aparece en la tabla y que la base guardó exactamente lo enviado.

**Acceptance Scenarios**:

1. **Given** que inicié sesión como `admin`, **When** abro la pantalla de productos, **Then** veo el listado y un control visible para crear un producto.
2. **Given** el control de creación, **When** lo activo, **Then** el formulario se abre en una ventana modal sobre el listado, sin cambiar de ruta, y el listado sigue visible detrás.
3. **Given** la modal abierta con `upcCode`, `categoryCode` o `subCategoryCode` vacíos, **When** intento guardar, **Then** no se guarda nada y se me indica cuál campo es obligatorio, tanto en el formulario como en la respuesta del servidor.
4. **Given** datos válidos en el formulario, **When** guardo, **Then** el producto queda registrado, la modal se cierra, veo una confirmación y el listado muestra el producto nuevo sin recargar la página.
5. **Given** un `upcCode` que ya existe en el catálogo, **When** intento registrarlo, **Then** no se guarda y se me informa que el código ya existe.
6. **Given** una Categoría elegida, **When** abro la lista de Subcategorías, **Then** solo aparecen las Subcategorías de esa Categoría; al cambiar de Categoría se limpia la Subcategoría elegida.
7. **Given** un `upcCode` ya presente en el catálogo, **When** lo escribo en el formulario antes de enviar, **Then** la propia pantalla me advierte que el código ya existe, usando el listado completo que ya tiene cargado.

---

### User Story 2 - Editar un producto existente (Priority: P2)

Desde la fila de un producto del listado, la persona `admin` abre la edición, ve el formulario con los datos actuales del producto —incluida su Categoría y Subcategoría— cambia lo que necesita y guarda. La fila del listado refleja el cambio y la fecha de modificación queda actualizada.

**Why this priority**: criterios de aceptación 2 y 7 de HU-02. El alta crea registros; la edición es la que mantiene el catálogo confiable, y reutiliza la misma modal del alta, que ya existe.

**Independent Test**: editar la descripción de un producto conocido, guardar, y comparar el listado, el detalle y la respuesta del servidor con el valor nuevo.

**Acceptance Scenarios**:

1. **Given** una fila del listado como `admin`, **When** elijo editar ese producto, **Then** se abre la modal con todos sus datos actuales precargados.
2. **Given** la modal de edición sin cambios válidos, **When** guardo, **Then** el producto conserva sus valores anteriores y el listado no cambia.
3. **Given** un cambio válido, **When** guardo, **Then** el producto queda actualizado, la fecha de modificación refleja el momento del cambio y el listado muestra los valores nuevos.
4. **Given** un `upcCode` que ya pertenece a otro producto, **When** intento guardarlo en la edición, **Then** no se guarda y se me informa que el código ya existe.
5. **Given** un producto que ya no existe, **When** intento editarlo, **Then** recibo un mensaje claro de que no existe y el catálogo queda intacto.

---

### User Story 3 - Eliminar un producto con confirmación (Priority: P3)

En el listado, la persona `admin` elige eliminar un producto. El sistema le pide confirmación identificando el producto; si confirma, el producto desaparece del listado y del catálogo; si cancela, no cambia nada.

**Why this priority**: criterio de aceptación 8 de HU-02. Cierra el ciclo del CRUD y es la única operación destructiva, por eso exige confirmación explícita.

**Independent Test**: eliminar un producto de prueba confirmando el diálogo, y verificar que desaparece del listado y que la consulta del catálogo ya no lo devuelve.

**Acceptance Scenarios**:

1. **Given** una fila del listado como `admin`, **When** elijo eliminar, **Then** se me pide confirmación mostrando qué producto voy a eliminar.
2. **Given** la confirmación visible, **When** cancelo, **Then** el producto sigue en el catálogo y el listado no cambia.
3. **Given** la confirmación visible, **When** confirmo, **Then** el producto desaparece del listado y el catálogo deja de contenerlo.
4. **Given** un producto que ya no existe, **When** intento eliminarlo, **Then** recibo un mensaje claro de que no existe.

---

### User Story 4 - El servidor decide y los mensajes son claros (Priority: P4)

Cualquier persona que use el catálogo recibe respuestas comprensibles y coherentes con lo que ve: un `manager` no encuentra opciones de escritura y, si arma la petición a mano, el servidor la rechaza; un identificador inexistente responde "no existe"; un dato inválido dice qué campo falla; un fallo inesperado no revela detalles internos.

**Why this priority**: criterios de aceptación 3, 9 y 10 de HU-02, más la regla de la constitución de que la autorización vive en el servidor. Es lo que hace segura y demostrable la historia en la defensa técnica.

**Independent Test**: con un token de `manager`, enviar escrituras directas contra la API y confirmar rechazo y catálogo intacto; con un `admin`, probar identificador inexistente, cuerpo inválido y código duplicado, y leer el mensaje de cada respuesta.

**Acceptance Scenarios**:

1. **Given** una sesión `manager` en la pantalla de productos, **When** reviso las opciones, **Then** no veo crear, editar ni eliminar.
2. **Given** un token de `manager`, **When** envío una escritura directa contra la API, **Then** se rechaza y ningún producto cambia.
3. **Given** una petición sin token o con token inválido, **When** toca un endpoint de productos, **Then** recibo un error de autenticación y el catálogo no cambia.
4. **Given** un identificador que no existe, **When** consulto, edito o elimino ese producto, **Then** recibo un mensaje claro de que no existe.
5. **Given** un cuerpo con campos obligatorios faltantes o inválidos, **When** envío una escritura, **Then** no se guarda y la respuesta indica qué campo es obligatorio.
6. **Given** un fallo inesperado del servidor, **When** ocurre, **Then** la persona ve un mensaje comprensible sin detalle técnico, y el detalle completo queda solo en el registro del servidor.

---

### Edge Cases

- **UPC con ceros a la izquierda**: `010433218194` se guarda y se muestra como texto de 12 dígitos; nunca se interpreta como número ni pierde el cero inicial.
- **Carrera de duplicados**: dos altas simultáneas con el mismo `upcCode` — una persiste y la otra recibe el mensaje de código existente; no quedan dos filas con el mismo código.
- **Combinación Categoría/Subcategoría inválida construida a mano**: la API la rechaza aunque el Front no la ofrezca.
- **Descripción vacía**: el producto puede guardarse sin descripción; la pantalla lo muestra explícitamente en lugar de un espacio en blanco ambiguo.
- **Identificador no numérico o malformado en la ruta**: respuesta de "no existe", sin detalle interno del motor de datos.
- **Sesión vencida con la modal abierta**: la petición recibe 401, la persona vuelve al acceso conservando la ruta de productos, y el catálogo no cambia.
- **Modal y accesibilidad**: foco atrapado dentro de la modal, cierre con teclado sin guardar, y ningún envío accidental al cerrar.
- **Catálogo vacío**: el listado muestra un estado explícito y la creación sigue disponible desde la misma pantalla.
- **Volumen**: con los 120 productos cargados, el listado completo sigue visible después de cada alta, edición o baja, sin paginar ni truncar.
- **Fechas**: toda fecha se transporta y persiste en UTC con formato ISO 8601, y se muestra legible en pantalla.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE mostrar en la pantalla de productos el listado con UpcDescription, UpcCode, Categoría, Subcategoría, fecha de alta y fecha de modificación, ya entregado por la historia de consulta (HU-04) y conservado en esta.
- **FR-002**: El sistema DEBE permitir registrar un producto con UpcCode, UpcDescription, Categoría y Subcategoría, mediante un formulario que se abre en una ventana modal sobre la pantalla de listado, sin cambiar de ruta.
- **FR-003**: Un producto nuevo DEBE exigir `upcCode`, `categoryCode` y `subCategoryCode`; si falta cualquiera, no se guarda y la respuesta indica qué campo es obligatorio. La pantalla DEBE aplicar la misma validación antes de enviar.
- **FR-004**: El `upcCode` DEBE ser único en el catálogo. Un intento de registrar o guardar un código existente DEBE rechazarse con un mensaje que lo explique, y el servidor DEBE ser la autoridad final del rechazo.
- **FR-005**: La pantalla DEBE advertir antes de enviar cuando el `upcCode` escrito ya figura en el listado completo que tiene cargado, sin depender de esa comprobación para la integridad del catálogo.
- **FR-006**: Categoría y Subcategoría DEBEN elegirse de listas con los valores existentes; la lista de Subcategorías DEBE limitarse a la Categoría elegida, y cambiar de Categoría DEBE limpiar la Subcategoría elegida.
- **FR-007**: La API DEBE rechazar toda combinación de Categoría y Subcategoría inexistente o inconsistente, aunque la petición se construya fuera del Front.
- **FR-008**: Al registrar un producto, el servidor DEBE fijar la fecha de alta, la fecha de modificación y los usuarios de alta y modificación a partir de la sesión autenticada y del reloj del servidor, en UTC con formato ISO 8601.
- **FR-009**: Al actualizar un producto, el servidor DEBE refrescar la fecha de modificación y el usuario de modificación a partir de la sesión, conservando la fecha y el usuario de alta.
- **FR-010**: El sistema DEBE permitir actualizar un producto existente identificado por su Id y responder con el producto actualizado; la pantalla DEBE reflejar los cambios en el listado.
- **FR-011**: El sistema DEBE permitir eliminar un producto existente identificado por su Id, previa confirmación explícita en la pantalla que identifique el producto a eliminar; al confirmar, el listado y el catálogo dejan de contenerlo.
- **FR-012**: Toda escritura sobre productos DEBE requerir un usuario autenticado con rol `admin`. Un `manager` NO DEBE ver las opciones de crear, editar ni eliminar y DEBE recibir un rechazo si construye la petición a mano, sin que el catálogo cambie.
- **FR-013**: Sin token o con token inválido, todo endpoint de productos DEBE responder con un error de autenticación y no modificar nada.
- **FR-014**: Un Id que no corresponde a ningún producto DEBE responder con un mensaje claro de que no existe, tanto en consulta como en edición y eliminación, sin exponer detalle interno.
- **FR-015**: Ante un fallo inesperado, la respuesta a la persona DEBE ser un mensaje comprensible sin detalle técnico; el detalle completo DEBE quedar registrado solo del lado del servidor.
- **FR-016**: La credencial DEBE viajar únicamente en la cabecera de autorización. Un campo `token` en el cuerpo de las escrituras DEBE ignorarse, como desviación deliberada registrada del criterio 9.
- **FR-017**: La eliminación DEBE exponerse solo como operación de borrado explícita. La ruta de borrado por enlace (`GET /products/:id/delete`) NO DEBE implementarse: responde "no existe".
- **FR-018**: La actualización DEBE aceptar las dos variantes que el enunciado presenta como equivalentes para el mismo recurso.
- **FR-019**: El sistema DEBE exponer la consulta de Categorías y de Subcategorías por Categoría, en modo solo lectura, para llenar las listas del formulario; su administración queda fuera de alcance.
- **FR-020**: Las fechas DEBEN viajar y persistirse en UTC con formato ISO 8601 y mostrarse de forma legible en la pantalla.

### Key Entities

- **Producto**: registro del catálogo. Se identifica internamente por un número y, en el negocio, por su código UPC de 12 dígitos único. Tiene descripción (puede faltar), una Subcategoría obligatoria, fecha de alta, fecha de modificación y los usuarios que lo dieron de alta y lo modificaron por última vez.
- **Subcategoría**: agrupación a la que pertenece un producto; tiene código y nombre y pertenece a una sola Categoría. Alimenta la lista del formulario ya filtrada por la Categoría elegida.
- **Categoría**: agrupación de Subcategorías; tiene código y nombre. Alimenta la primera lista del formulario.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un `admin` registra un producto válido en menos de 1 minuto y sin abandonar la pantalla de listado (0 navegaciones a otra ruta).
- **SC-002**: El 100 % de los intentos de guardar con un campo obligatorio vacío se bloquea y nombra el campo que falta, tanto en la pantalla como en el servidor.
- **SC-003**: El 100 % de los intentos de usar un código UPC ya existente se rechaza y la cantidad de productos del catálogo no cambia.
- **SC-004**: El 100 % de las combinaciones Categoría/Subcategoría inválidas se rechaza, incluso enviadas fuera de la pantalla.
- **SC-005**: Un `manager` encuentra 0 controles de escritura y el 100 % de sus escrituras directas se rechaza sin cambiar el catálogo.
- **SC-006**: El 100 % de las altas, ediciones y bajas confirmadas se reflejan en el listado visible sin recargar la página manualmente.
- **SC-007**: El 100 % de las eliminaciones exige confirmación previa; cancelar deja el catálogo sin cambios en todos los casos.
- **SC-008**: El 100 % de las peticiones sobre un Id inexistente recibe un mensaje claro de "no existe" y 0 respuestas exponen detalle técnico interno.
- **SC-009**: Después de cualquier secuencia de alta, edición y baja, el listado muestra exactamente los productos que existen en el catálogo, sin filas fantasma ni productos perdidos.

## Assumptions

- **Modal de creación**: el formulario de creación es una modal sobre la pantalla de listado, según la indicación explícita de esta entrega. La edición reutiliza la misma modal precargada, por consistencia de uso y para no duplicar formularios; si se prefiere otra forma para edición, es un cambio de alcance de interfaz.
- **Confirmación de eliminación**: se resuelve con un diálogo de confirmación dentro de la aplicación que identifica el producto; no se usa un enlace que borre al abrirse.
- **Auditoría del lado del servidor** (desviación deliberada del criterio 7): el enunciado pide que el formulario envíe `DateAdded`, `AddedBy`, `UpdatedDate` y `ModifiedBy`. Se rechaza porque una auditoría que envía el cliente es falseable: el servidor fija fechas y usuarios desde la sesión y su propio reloj. La desviación se registra en `README.md` e `ia/README.md`, y se conserva el efecto visible: la persona ve las fechas y los usuarios en pantalla.
- **Credencial solo en la cabecera** (desviación deliberada del criterio 9): el campo `token` del cuerpo se ignora; la sesión viaja en `Authorization: Bearer`, como ya queda implementado y documentado.
- **Sin detalle técnico en la respuesta** (desviación deliberada del criterio 10): el mensaje al usuario es comprensible y el detalle completo queda en el registro del servidor, nunca en la respuesta.
- **Rutas de escritura**: la actualización responde a `PUT` y a `PATCH` sobre `/products/:id`, porque el enunciado los presenta como equivalentes; la baja es `DELETE /products/:id`. La ruta `GET /products/:id/delete` no se implementa y responde "no existe".
- **Códigos de respuesta**: éxito de alta 201, de actualización 200 y de baja 204; duplicado de UPC como conflicto (409); campos inválidos como petición inválida (400); Id inexistente como no encontrado (404); rol insuficiente 403; sin sesión válida 401. Los códigos exactos quedan a confirmar en el plan, pero cada caso debe ser distinguible por el mensaje.
- **Lista de Subcategorías dependiente**: se implementa como parte del criterio 6 de HU-02; también cubre el extra HU-E3 sin ampliar el alcance de esta historia.
- **Descripción opcional**: `UpcDescription` puede faltar; el catálogo ya contiene productos sin descripción y el criterio 4 no la exige.
- **Orden y volumen**: el listado mantiene el orden natural por identificador interno, sin paginación ni búsqueda; el catálogo de la prueba tiene 120 productos.
- **Dependencias**: requiere base de datos (001), carga inicial (002), autenticación (003), sesión del Front (004) y consulta de productos (005) funcionando. Las credenciales de prueba son las sembradas por la carga inicial.
- **Idioma**: la interfaz y los mensajes al usuario siguen el español ya usado en el Front; los identificadores técnicos y el código se mantienen en inglés.
