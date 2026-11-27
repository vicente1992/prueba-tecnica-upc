# Feature Specification: Estructura del catálogo y carga inicial

**Feature Branch**: `002-catalog-initial-load`
**Created**: 2026-11-27
**Status**: Draft
**Input**: User description: "HU-01 · Estructura del catálogo y carga inicial"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Poblar el catálogo desde el archivo oficial (Priority: P1)

Como dueño del catálogo, quiero cargar de una sola vez las categorías, subcategorías y productos que hoy viven en el archivo CSV, para arrancar el sistema con la información real sin capturarla a mano.

**Why this priority**: sin catálogo cargado no hay nada que consultar ni gestionar. Es la base de todo el producto y bloquea las demás historias.

**Independent Test**: ejecutar la carga sobre un catálogo vacío y verificar que el resumen informa cuántas categorías, subcategorías y productos quedaron, y que el catálogo resultante coincide con el archivo.

**Acceptance Scenarios**:

1. **Given** un catálogo vacío, **When** se ejecuta la carga inicial, **Then** se crean las categorías, subcategorías y productos presentes en el archivo y se informa la cantidad de cada uno.
2. **Given** una ejecución de carga terminada, **When** se revisa el resultado, **Then** cada fila del archivo está contabilizada: cargada o registrada como rechazada con su motivo, sin filas perdidas.
3. **Given** una fila con datos inválidos, **When** se ejecuta la carga, **Then** esa fila no se incorpora al catálogo, queda registrada como rechazada con un motivo identificable, y el resto de las filas válidas sí se carga.
4. **Given** una fila cuyo UPC viene con ceros a la izquierda, **When** se incorpora al catálogo, **Then** el código conserva los doce dígitos exactos, incluido el cero inicial.
5. **Given** una fila cuya subcategoría no pertenece a la categoría indicada, **When** se ejecuta la carga, **Then** la fila se rechaza con un motivo explícito y no se crea un producto en una clasificación inconsistente.

---

### User Story 2 - Navegar la jerarquía del catálogo (Priority: P1)

Como responsable del catálogo, quiero recorrer la jerarquía Categoría → Subcategoría → Producto, para entender cómo está organizada la información y llegar a los productos de un rubro.

**Why this priority**: es el criterio que demuestra que la estructura quedó bien modelada; si la jerarquía no se puede recorrer, la carga no sirvió de nada.

**Independent Test**: consultar una categoría, listar sus subcategorías, entrar a una subcategoría y verificar que devuelve sus productos y la categoría a la que pertenece.

**Acceptance Scenarios**:

1. **Given** una categoría con subcategorías, **When** se la consulta, **Then** se obtienen todas sus subcategorías.
2. **Given** una subcategoría, **When** se la consulta, **Then** se obtienen todos sus productos y la categoría a la que pertenece.
3. **Given** un producto cualquiera del catálogo, **When** se revisa su clasificación, **Then** pertenece a una sola subcategoría y esa subcategoría pertenece a una sola categoría.
4. **Given** una categoría sin subcategorías, **When** se la consulta, **Then** se informa una lista vacía y no un error.

---

### User Story 3 - Repetir la carga sin ensuciar el catálogo (Priority: P2)

Como operador, quiero poder volver a ejecutar la carga las veces que haga falta, para recuperarme de un error o de un entorno nuevo sin duplicar información ni perder lo que ya estaba.

**Why this priority**: la instalación y la defensa incluyen volver a correr la carga; si duplica, el catálogo queda inservible y el error es difícil de revertir.

**Independent Test**: ejecutar la carga dos veces seguidas y comparar los totales del catálogo y el resumen de la segunda ejecución.

**Acceptance Scenarios**:

1. **Given** una carga ya ejecutada, **When** se la ejecuta de nuevo, **Then** no se duplica ninguna categoría, subcategoría ni producto.
2. **Given** una carga ya ejecutada, **When** se la ejecuta de nuevo, **Then** el resumen informa que no se crearon productos nuevos y el total del catálogo no cambia.
3. **Given** una carga interrumpida antes de terminar, **When** se revisa el catálogo, **Then** no queda parcialmente modificado.
4. **Given** un catálogo con productos cargados, **When** se ejecuta la carga de nuevo, **Then** los productos existentes conservan su clasificación.

---

### User Story 4 - Cuentas de acceso listas tras la carga (Priority: P3)

Como dueño del catálogo, quiero que la carga deje creadas las cuentas de administrador y de gerencia, para poder entrar al sistema apenas termina la instalación.

**Why this priority**: habilita las historias de autenticación y roles. Sin estas cuentas el sistema queda inaccesible, pero su creación es una consecuencia menor de la carga.

**Independent Test**: sobre una base recién creada, ejecutar la carga e intentar iniciar sesión con ambas cuentas.

**Acceptance Scenarios**:

1. **Given** una base recién creada, **When** termina la carga inicial, **Then** existen las cuentas de administrador y de gerencia con sus roles correspondientes.
2. **Given** las cuentas ya creadas, **When** se ejecuta la carga otra vez, **Then** las cuentas no se duplican ni se modifican.
3. **Given** las cuentas creadas, **When** alguien inicia sesión, **Then** las credenciales documentadas funcionan en el primer intento.

---

### Edge Cases

- **UPC con cero inicial**: `010433218194` debe conservarse con doce caracteres; si se tratara como número, colisionaría con `10433218194` y se perdería un producto.
- **UPC repetido en el archivo**: el mismo código aparece dos veces con el mismo producto (duplicado exacto) y dos veces con productos distintos. El primero se colapsa; en el segundo gana el registro con la fecha de modificación más reciente y el otro queda registrado como duplicado.
- **UPC en notación científica** (`4.24E+11`): la precisión ya se perdió; se rechaza sin intentar reconstruirlo.
- **UPC con letra en lugar de dígito** (`32871O122691`): se rechaza sin autocorregir.
- **UPC con espacios alrededor**: se normaliza y se acepta.
- **Códigos de categoría o subcategoría en minúsculas**: se normalizan al valor existente y no generan categorías nuevas.
- **Descripción vacía**: se acepta; solo el UPC, la categoría y la subcategoría son obligatorios.
- **Descripción con comas o comillas**: se interpreta como un único valor; no parte la fila.
- **Fila con columnas de más o de menos**: se rechaza por estructura inválida, sin intentar adivinar qué campo se corrió.
- **Fecha inexistente** (`2026-02-30`): se rechaza.
- **Fecha en formato no normalizado** (`15/03/2026 10:00`): se rechaza; no se adivina el orden día/mes.
- **Fecha de modificación anterior a la de alta**: se acepta con una advertencia registrada.
- **Archivo ausente o ilegible**: la carga falla con un mensaje claro y el catálogo queda intacto.
- **Carga ejecutada dos veces en simultáneo**: el catálogo no queda duplicado ni inconsistente.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE organizar cada producto en exactamente una subcategoría, y cada subcategoría en exactamente una categoría.
- **FR-002**: El sistema DEBE permitir, desde una categoría, conocer todas sus subcategorías; y desde una subcategoría, todos sus productos y la categoría a la que pertenece.
- **FR-003**: El sistema DEBE leer el archivo oficial del catálogo y crear las categorías, subcategorías y productos que contiene.
- **FR-004**: Toda fila del archivo DEBE quedar contabilizada: incorporada al catálogo o registrada como rechazada con un motivo. Ninguna fila puede desaparecer sin dejar rastro.
- **FR-005**: El sistema DEBE rechazar una fila cuando su UPC no tenga exactamente doce dígitos numéricos, cuando falte el código de categoría o de subcategoría, cuando la subcategoría no pertenezca a la categoría indicada, cuando una fecha no exista o no esté en el formato normalizado, o cuando la cantidad de columnas no sea la esperada.
- **FR-006**: El UPC DEBE conservarse como texto de doce dígitos, preservando ceros a la izquierda, y DEBE ser único en todo el catálogo.
- **FR-007**: Un producto DEBE tener UPC, categoría y subcategoría para poder existir.
- **FR-008**: El sistema DEBE rechazar cualquier producto cuya subcategoría no pertenezca a la categoría indicada, sin crear una clasificación inconsistente.
- **FR-009**: La carga DEBE informar al terminar la cantidad de categorías, subcategorías y productos resultantes, y la cantidad de filas rechazadas con sus motivos.
- **FR-010**: Volver a ejecutar la carga NO DEBE duplicar categorías, subcategorías, productos ni cuentas.
- **FR-011**: Una carga que falla o se interrumpe NO DEBE dejar el catálogo parcialmente modificado.
- **FR-012**: La carga DEBE dejar creadas las cuentas de administrador y de gerencia con las credenciales documentadas, sin duplicarlas en ejecuciones posteriores.
- **FR-013**: Las fechas DEBEN registrarse y devolverse en UTC con formato normalizado (`YYYY-MM-DDTHH:mm:ssZ`).
- **FR-014**: Las fechas de alta y de última modificación DEBEN ser asignadas por el sistema y no depender del valor que envíe el cliente.
- **FR-015**: Los códigos de categoría y subcategoría DEBEN normalizarse (por ejemplo, mayúsculas y sin espacios) antes de compararse, para no crear duplicados por diferencias de escritura.
- **FR-016**: Los productos DEBEN conservar su clasificación cuando se vuelve a ejecutar la carga.
- **FR-017**: El catálogo NO DEBE contener productos sin subcategoría ni subcategorías sin categoría después de una carga exitosa.
- **FR-018**: Cuando dos filas traen el mismo UPC con productos distintos, el sistema DEBE conservar el registro con la fecha de modificación más reciente y registrar el otro como duplicado.

### Key Entities *(include if feature involves data)*

- **Categoría**: agrupación de primer nivel del catálogo. Se identifica por un código y tiene un nombre visible.
- **Subcategoría**: agrupación de segundo nivel, pertenece a una única categoría. Se identifica por un código y tiene un nombre visible.
- **Producto**: ítem del catálogo identificado por un UPC de doce dígitos, con descripción, una subcategoría, y las fechas de alta y de última modificación junto con los usuarios que las registraron.
- **Registro de importación**: la fila tal como vino del archivo, con su número de línea, su estado (incorporada, rechazada o duplicada) y los motivos. Es la evidencia de que ninguna fila se perdió.
- **Usuario**: cuenta que accede al sistema, con nombre de usuario, credencial y rol (administrador o gerente).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100 % de las filas del archivo queda contabilizado en una sola ejecución: incorporadas al catálogo o rechazadas con motivo.
- **SC-002**: Una carga completa sobre un catálogo vacío termina en menos de 60 segundos.
- **SC-003**: El catálogo resultante de una carga sobre el archivo oficial contiene 5 categorías, 17 subcategorías y 109 productos únicos.
- **SC-004**: Ejecutar la carga por segunda vez agrega 0 productos, 0 subcategorías y 0 categorías, y el total del catálogo no cambia.
- **SC-005**: Una persona puede pasar de una categoría a los productos de una de sus subcategorías en no más de dos consultas.
- **SC-006**: Sobre una base recién creada, las dos cuentas documentadas inician sesión correctamente en el primer intento.
- **SC-007**: Ninguna carga exitosa deja productos sin subcategoría ni subcategorías sin categoría (0 registros huérfanos).

## Assumptions

- El archivo oficial es `data/productos.csv`, viaja con el repositorio y es la única fuente del catálogo inicial.
- La carga se ejecuta como un comando del entorno de la API, no como una pantalla: el enunciado pide un comando documentado y permite exponerla como endpoint, pero no lo exige.
- El archivo no trae nombres de categoría ni de subcategoría, solo códigos; se usa el código como nombre visible para no inventar información.
- El archivo tiene 120 filas de datos; 9 incumplen las reglas anteriores y quedan registradas como rechazadas, y 111 son válidas. Tras colapsar los dos UPC repetidos quedan 109 productos.
- Las filas rechazadas se conservan como evidencia de auditoría pero no forman parte del catálogo consultable.
- Las fechas de alta y modificación las asigna el sistema (decisión del autor del proyecto), lo que se aparta del criterio 7 de HU-02 y queda documentado en el README.
- Las cuentas de acceso y el esquema del catálogo ya existen por la feature `001-database-setup`; esta historia las reutiliza y solo garantiza que la carga las deje disponibles.
- Se asume que el catálogo inicial está vacío o contiene únicamente datos de cargas previas del mismo archivo.

## Dependencies

- Feature `001-database-setup`, que aporta el esquema, las restricciones y las cuentas de acceso.
- El archivo `data/productos.csv` del repositorio.

## Out of Scope

- Alta, edición y borrado de productos (HU-02).
- Inicio de sesión y aplicación de roles (HU-03 y HU-04).
- Alta, edición y borrado de categorías y subcategorías.
- Pantallas del Front.
- Administración de usuarios desde el Front.
