# Feature Specification: Consulta del catálogo de productos

**Feature Branch**: `005-product-catalog-query`

**Created**: 2026-11-27

**Status**: Draft

**Input**: User description: "HU-04 · Consulta de productos para backend y front"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver el catálogo completo en una pantalla (Priority: P1)

Una persona con rol `manager` inicia sesión, entra a la pantalla de productos y ve todos los productos del catálogo en una tabla: descripción, código UPC, categoría, subcategoría, fecha de alta y fecha de modificación. Recorre la lista completa sin pedir nada más.

**Why this priority**: es el criterio de aceptación 1 de HU-04 y la razón de ser de la historia: gerencia necesita revisar el catálogo sin tocarlo. Sin la pantalla de listado no hay nada que consultar, y es la única pieza que ya tiene datos reales (120 productos de la carga inicial) en cuanto la API responde.

**Independent Test**: con el catálogo cargado, entrar como `manager@prueba.local` y abrir la pantalla de productos: se ven las seis columnas pedidas y la cantidad de filas coincide con los productos existentes.

**Acceptance Scenarios**:

1. **Given** que inicié sesión con el rol `manager`, **When** abro la pantalla de productos, **Then** veo el listado con UpcDescription, UpcCode, Categoría, Subcategoría, fecha de alta y fecha de modificación.
2. **Given** que inicié sesión con el rol `admin`, **When** abro la misma pantalla, **Then** veo el mismo listado completo, porque el rol administrativo usa los mismos endpoints de consulta.
3. **Given** un catálogo con productos cargados, **When** la lista se muestra, **Then** cada producto aparece una vez y ninguno queda fuera, incluidos los que tienen descripciones repetidas o códigos UPC que empiezan con cero.

---

### User Story 2 - Ver el detalle de un producto (Priority: P2)

Desde la lista, la persona elige un producto y ve toda su información: los datos de la fila más el código de categoría, el código de subcategoría y quién lo dio de alta y quién lo modificó por última vez.

**Why this priority**: criterio de aceptación 2 de HU-04. El listado sirve para ubicar el registro; el detalle es el que permite revisar la información completa de un producto puntual.

**Independent Test**: abrir el detalle de un producto conocido y comparar cada campo con lo que devuelve la API y con lo que dice el CSV de origen.

**Acceptance Scenarios**:

1. **Given** un producto existente en la lista, **When** consulto su detalle, **Then** veo UpcDescription, UpcCode, nombre y código de Categoría, nombre y código de Subcategoría, fecha de alta, fecha de modificación, usuario de alta y usuario de modificación.
2. **Given** un producto que no existe, **When** pido su detalle, **Then** el sistema responde que no lo encontró y no muestra información de otro producto.
3. **Given** un producto con descripción vacía, **When** lo consulto, **Then** la pantalla indica que no tiene descripción en lugar de mostrar un espacio en blanco ambiguo.

---

### User Story 3 - Consultar sin poder modificar (Priority: P3)

La persona con rol `manager` revisa el catálogo y no encuentra ninguna opción de crear, editar ni eliminar. Si construye la petición de escritura a mano contra la API, el servidor la rechaza con 403 y el catálogo queda igual.

**Why this priority**: criterios de aceptación 3 y 4 de HU-04, y el valor de negocio declarado de la historia: revisar sin riesgo de modificar por error. Es la mitad que convierte la pantalla en una herramienta segura, y el permiso debe vivir en la API, no en los botones.

**Independent Test**: entrar como `manager`, confirmar que no hay controles de escritura en la pantalla, y enviar por fuera del Front una petición de escritura sobre productos con el token del manager: responde 403 y el conteo de productos no cambia.

**Acceptance Scenarios**:

1. **Given** que estoy en la pantalla de productos como `manager`, **When** reviso las opciones disponibles, **Then** no veo las opciones de crear, editar ni eliminar.
2. **Given** un usuario con rol `manager`, **When** intenta crear, editar o eliminar directamente en la API, **Then** recibe un error 403.
3. **Given** un usuario con rol `manager`, **When** consulta el listado o un detalle, **Then** recibe la información normalmente: la restricción alcanza solo a las escrituras.

---

### Edge Cases

- **Catálogo vacío**: la pantalla muestra un estado explícito de "no hay productos" y no un error ni una tabla vacía sin explicación.
- **Sesión vencida durante la consulta**: la respuesta 401 devuelve a la pantalla de acceso conservando la ruta solicitada, en línea con lo que ya hace el área privada.
- **Token ausente o inválido**: la API responde 401 antes de evaluar cualquier dato del catálogo.
- **Identificador inexistente o no numérico** en la ruta del detalle: respuesta 404 con un mensaje propio, sin detalle interno del motor de datos.
- **Descripción vacía**: el catálogo admite productos sin descripción; la interfaz lo dice explícitamente en listado y detalle.
- **Volumen**: el catálogo de la prueba tiene 120 productos; la pantalla debe mostrarlos completos sin paginar ni truncar.
- **Escritura forjada por `manager`**: la petición se rechaza con 403 y ninguna fila cambia, aunque la ruta de escritura todavía no exista (ver Assumptions).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE exponer el listado completo de productos, sin paginación, con UpcCode, UpcDescription, nombre de Categoría, nombre de Subcategoría, fecha de alta y fecha de modificación por cada producto.
- **FR-002**: El listado DEBE incluir todos los productos del catálogo, una vez cada uno, conservando el código UPC como texto de 12 dígitos con sus ceros a la izquierda.
- **FR-003**: Solo un usuario autenticado con rol `admin` o `manager` DEBE poder consultar el listado y el detalle. Sin token o con token inválido la respuesta es 401.
- **FR-004**: El sistema DEBE exponer el detalle de un producto con todos sus datos: UpcCode, UpcDescription, nombre y código de Categoría, nombre y código de Subcategoría, fecha de alta, fecha de modificación, usuario de alta y usuario de modificación.
- **FR-005**: Un identificador que no corresponde a ningún producto DEBE responder 404 con un mensaje propio, sin exponer detalle interno del motor de datos.
- **FR-006**: Las fechas DEBEN viajar en formato ISO 8601 en UTC y mostrarse en la pantalla en una forma legible para la persona.
- **FR-007**: La pantalla de productos DEBE mostrar el listado con las seis columnas de HU-04 y un acceso al detalle de cada fila.
- **FR-008**: La pantalla de detalle DEBE mostrar todos los campos de FR-004 y una forma de volver al listado.
- **FR-009**: Un usuario con rol `manager` NO DEBE ver opciones de crear, editar ni eliminar en la pantalla de productos.
- **FR-010**: La API DEBE rechazar con 403 toda escritura sobre el catálogo cuando el token pertenece a un usuario `manager`, con independencia de lo que muestre el Front.
- **FR-011**: La consulta NO DEBE modificar el catálogo: ninguna petición de esta historia crea, edita, elimina ni marca filas.
- **FR-012**: Ante un catálogo vacío, las pantallas DEBEN mostrar un estado explícito y no un error.
- **FR-013**: Ante un 401 durante la consulta, el Front DEBE devolver a la pantalla de acceso conservando la ruta solicitada.
- **FR-014**: Un producto sin descripción DEBE mostrarse con una indicación explícita de ausencia, tanto en el listado como en el detalle.

### Key Entities

- **Producto**: registro del catálogo. Se identifica internamente por un número y, en el negocio, por su código UPC de 12 dígitos. Tiene descripción (puede faltar), una subcategoría obligatoria, fecha de alta, fecha de modificación y los usuarios que lo dieron de alta y lo modificaron por última vez.
- **Subcategoría**: agrupación a la que pertenece un producto; tiene código y nombre. Un producto pertenece a una sola subcategoría.
- **Categoría**: agrupación de subcategorías; tiene código y nombre. Se muestra en el listado y el detalle a través de la subcategoría del producto.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Una persona con rol `manager` llega desde el acceso hasta el listado completo del catálogo en menos de 3 pasos y ve las seis columnas pedidas en el 100 % de las filas.
- **SC-002**: El 100 % de los productos que existen en la base aparece en la lista, exactamente una vez, y ninguno se pierde por ceros a la izquierda, descripciones repetidas o descripciones vacías.
- **SC-003**: El detalle de cualquier producto muestra el 100 % de los campos almacenados; ninguna consulta de un producto conocido queda incompleta.
- **SC-004**: Un `manager` encuentra 0 controles de crear, editar o eliminar en la pantalla de productos.
- **SC-005**: El 100 % de los intentos de escritura de un `manager` contra la API se rechaza con 403 y la cantidad de productos del catálogo permanece igual después del intento.
- **SC-006**: Un `admin` obtiene la misma información que un `manager` en el listado y en el detalle, sin campos faltantes ni respuestas distintas.

## Assumptions

- **Alcance de la consulta**: la historia cubre el listado y el detalle de productos. Las pantallas y endpoints de categorías y subcategorías como listas independientes quedan para la historia del CRUD (HU-02), que es quien necesita llenar formularios; acá categoría y subcategoría viajan dentro de cada producto.
- **Sin búsqueda, filtros ni paginación**: el catálogo tiene 120 productos y la historia pide "ver los productos". Se muestran todos. Si más adelante hace falta filtrar, es alcance nuevo (y HU-E3 cubre la selección dependiente en formularios, no la consulta).
- **Orden del listado**: se presenta en el orden natural del catálogo (por identificador interno ascendente), que coincide con el orden de carga y es estable entre visitas.
- **HU-02 todavía no existe**: en esta entrega no hay rutas de escritura de productos. Por eso un `manager` que fuerce hoy un POST/PUT/DELETE sobre `/products` recibe 404 (la ruta no está registrada), no 403. La garantía de 403 ya está implementada como guarda global por método HTTP y probada contra una ruta de prueba; se aplica automáticamente a las rutas de escritura en cuanto HU-02 las registre. La secuencia y su efecto en la demostración quedan documentados en el README y en `ia/` al cerrar la historia.
- **Rol administrador**: el `admin` ve las mismas pantallas en modo consulta en esta historia; sus acciones de escritura llegan con HU-02 y la pantalla ya quedará preparada para mostrarlas solo a él.
- **Identificador de detalle**: la ruta usa el identificador interno del producto, tal como figura en la tabla de endpoints del enunciado, no el UPC.
- **Dependencias**: requiere el catálogo cargado por las features 001 y 002 y la sesión del Front (feature 004) funcionando. Las credenciales de prueba son las sembradas por la carga inicial.
