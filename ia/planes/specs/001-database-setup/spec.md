# Feature Specification: Configuración de la base de datos del catálogo

**Feature Branch**: `001-database-setup`

**Created**: 2026-11-27

**Status**: Draft

**Input**: User description: "requiero implementar la configuracion de la db"

## Clarifications

### Session 2026-11-27

- Q: ¿Quién es dueño de las fechas de alta y modificación de un producto? → A: La base. `date_added` y `updated_date` se asignan automáticamente al insertar, y `updated_date` se reasigna en cada actualización; los valores que envíe el cliente para esos dos campos se ignoran.
- Q: ¿Qué debe hacer la base con una fecha enviada sin zona horaria explícita? → A: La pregunta deja de aplicar: la base no acepta fechas del cliente para esos campos, así que no hay zona que interpretar. La API sigue devolviendo las fechas en ISO 8601 con `Z`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Esquema del catálogo reproducible desde cero (Priority: P1)

Quien levanta el proyecto por primera vez necesita que la base quede con la estructura completa del catálogo —categorías, subcategorías y productos— sin ejecutar pasos manuales ni recordar el orden correcto.

**Why this priority**: sin estructura no hay nada que cargar, consultar ni administrar. Es la base de HU-01 y de todas las historias siguientes, y el enunciado exige que el modelo se cree de forma reproducible.

**Independent Test**: partir de una base vacía, ejecutar el paso documentado de preparación y verificar que las tres entidades existen con sus relaciones y restricciones.

**Acceptance Scenarios**:

1. **Given** una base de datos vacía, **When** se ejecuta el paso de preparación documentado, **Then** quedan creadas las estructuras de categorías, subcategorías, productos y usuarios, sin errores.
2. **Given** la base ya preparada, **When** se ejecuta el mismo paso otra vez, **Then** el resultado es el mismo y no se duplica ni se destruye información.
3. **Given** un integrante nuevo del equipo, **When** sigue el README en un equipo limpio, **Then** obtiene la misma estructura sin decisiones manuales.

---

### User Story 2 - La base impide datos inválidos (Priority: P2)

Quien opera el catálogo necesita que las reglas de negocio no dependan de que la aplicación las recuerde: un producto con código repetido, con código mal formado o con una subcategoría de otra categoría no debe poder existir.

**Why this priority**: la validación en la base es la última línea de defensa; si se carga el CSV por fuera de la API, igual tiene que quedar consistente.

**Independent Test**: intentar insertar directamente en la base un producto con UPC duplicado, con UPC que no sea de 12 dígitos y con una subcategoría que pertenece a otra categoría; los tres intentos deben fallar.

**Acceptance Scenarios**:

1. **Given** un producto existente con un UPC, **When** se intenta guardar otro producto con el mismo UPC, **Then** la base rechaza la operación.
2. **Given** un UPC con ceros iniciales, **When** se guarda, **Then** el valor conserva los 12 caracteres exactos, ceros incluidos.
3. **Given** un UPC que no tiene exactamente 12 dígitos, **When** se intenta guardar, **Then** la base rechaza la operación.
4. **Given** una subcategoría que pertenece a una categoría distinta de la indicada para el producto, **When** se intenta guardar, **Then** la operación se rechaza.
5. **Given** un producto sin UPC, sin categoría o sin subcategoría, **When** se intenta guardar, **Then** la operación se rechaza.

---

### User Story 3 - Cuentas iniciales listas para iniciar sesión (Priority: P3)

Quien evalúa el proyecto necesita entrar al sistema con las credenciales documentadas apenas termina la preparación, sin crear usuarios a mano.

**Why this priority**: el criterio de aceptación de HU-01 exige que la carga inicial deje las cuentas de prueba disponibles; sin ellas no se puede demostrar la autenticación ni los roles.

**Independent Test**: terminar la preparación y verificar que las dos cuentas documentadas existen con su rol correcto.

**Acceptance Scenarios**:

1. **Given** una base recién preparada, **When** se consultan los usuarios, **Then** existen las cuentas `admin@prueba.local` (rol admin) y `manager@prueba.local` (rol manager).
2. **Given** esas cuentas, **When** se repite la preparación, **Then** siguen existiendo una sola vez cada una.
3. **Given** un usuario almacenado, **When** se inspecciona la base, **Then** la contraseña no se puede leer en texto plano.

---

### Edge Cases

- La base se prepara sobre un esquema que ya tiene datos: la preparación no debe borrar ni duplicar registros.
- Se intenta guardar una subcategoría cuyo código no existe: el producto se rechaza.
- Un cliente envía fechas de alta o modificación inventadas: la base las descarta y conserva las suyas, sin devolver error.
- Se actualiza un producto sin tocar ninguna fecha: `updated_date` cambia igual, porque el trigger no depende de los campos enviados.
- Dos procesos intentan insertar el mismo UPC al mismo tiempo: solo uno gana y el otro recibe un error identificable.
- El servicio de base de datos no está disponible al preparar: el error es explícito y no deja el esquema a medio crear.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema DEBE persistir categorías identificadas por un código único, con su nombre.
- **FR-002**: El sistema DEBE persistir subcategorías identificadas por un código único, cada una perteneciente a exactamente una categoría.
- **FR-003**: El sistema DEBE impedir la existencia de una subcategoría sin categoría.
- **FR-004**: El sistema DEBE persistir productos con código UPC, descripción, subcategoría, fecha de alta, fecha de modificación, usuario de alta y usuario de modificación.
- **FR-005**: El código UPC DEBE almacenarse como texto de exactamente 12 caracteres, conservando ceros iniciales.
- **FR-006**: La base DEBE rechazar cualquier UPC que no sean 12 dígitos.
- **FR-007**: La base DEBE rechazar un UPC duplicado en todo el catálogo.
- **FR-008**: La base DEBE rechazar un producto cuya subcategoría no exista.
- **FR-009**: La base DEBE rechazar un producto sin UPC, sin categoría o sin subcategoría.
- **FR-010**: Las fechas DEBEN almacenarse en UTC con precisión de segundos y devolverse en formato ISO 8601 al consultarlas.
- **FR-011**: El sistema DEBE persistir usuarios con nombre de usuario único, contraseña no recuperable en texto plano y un rol entre `admin` y `manager`.
- **FR-012**: La preparación DEBE dejar creadas las cuentas `admin@prueba.local` y `manager@prueba.local` con sus roles, de forma idempotente.
- **FR-013**: El sistema DEBE registrar cada fila del archivo de origen con su número de línea, su contenido crudo, su estado y el motivo cuando se rechaza, para no perder ningún registro de la fuente oficial.
- **FR-014**: La estructura DEBE crearse desde una base vacía con un único paso documentado, sin intervención manual.
- **FR-015**: Cada cambio de estructura DEBE quedar registrado como un paso reproducible y aplicable sobre una base existente sin pérdida de datos.
- **FR-016**: Re-ejecutar la preparación NO DEBE duplicar registros ni destruir información existente.
- **FR-017**: La base DEBE asignar la fecha de alta y la de modificación al crear un producto, y reasignar la de modificación en cada actualización, sin depender de los valores que envíe el cliente.

### Key Entities

- **Categoría**: código único, nombre. Agrupa subcategorías.
- **Subcategoría**: código único, nombre, categoría a la que pertenece. Agrupa productos.
- **Producto**: UPC de 12 caracteres único, descripción, subcategoría, fechas de alta y modificación, usuarios de alta y modificación.
- **Usuario**: nombre de usuario único, contraseña almacenada de forma no legible, rol (`admin` o `manager`).
- **Registro de importación**: número de línea del archivo de origen, contenido crudo, estado y motivo de rechazo.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Una persona que nunca vio el proyecto deja la base lista en menos de 5 minutos siguiendo el README, sin pedir ayuda.
- **SC-002**: El 100 % de los datos que violan una regla de negocio (UPC duplicado, UPC mal formado, subcategoría ajena o inexistente, campos obligatorios vacíos) es rechazado por la base aunque se inserte por fuera de la aplicación.
- **SC-003**: Ejecutar la preparación dos veces seguidas deja exactamente el mismo número de registros en cada entidad (cero duplicados).
- **SC-004**: Al terminar la preparación, ambas cuentas de prueba existen y permiten iniciar sesión con las credenciales del README.
- **SC-005**: Un cambio de estructura posterior se aplica sobre una base con datos existentes sin pérdida de información y queda registrado como paso reproducible.
- **SC-006**: Ningún registro de la fuente oficial se pierde: toda fila del archivo de origen es consultable en el registro de importación, con su estado.

## Assumptions

- La base relacional es PostgreSQL 16, levantada con el `docker-compose.yml` entregado, según el stack obligatorio del enunciado y el principio I de la constitución.
- La capa de persistencia se implementa con Prisma, decisión del autor del proyecto: migraciones versionadas para el requisito de reproducibilidad y `CHECK` agregado manualmente en la migración generada, porque Prisma no expresa esa restricción.
- Las contraseñas se almacenan con hash, aunque el enunciado pida poder leerlas "para soporte": es una desviación deliberada registrada en el README y en `ia/README.md` (principio II de la constitución).
- El código UPC se guarda como texto y no como número, porque el archivo de origen contiene un UPC con cero inicial que colisionaría con otro registro si se interpretara como entero.
- La categoría de un producto se deduce de su subcategoría; la API recibe el código de categoría solo para validar coherencia.
- La preparación de la base y la carga del archivo de origen son pasos distintos: esta especificación cubre la estructura y las cuentas iniciales, no la lógica de carga de las 120 filas.
- Los nombres visibles de categorías y subcategorías se toman del código, porque el archivo de origen no trae nombres.
- Las fechas de alta y modificación las asigna la base, no el cliente (ver Clarifications). Se desvía del criterio 7 de HU-02 y debe quedar registrado en `README.md` y en `ia/README.md`.

## Dependencies

- PostgreSQL 16 disponible según el `docker-compose.yml` del repositorio.
- Variables de entorno documentadas en `.env.example` y versionadas en `.env`.
- Principios ratificados en `.specify/memory/constitution.md` (stack obligatorio, integridad del UPC, autorización en el servidor).

## Out of Scope

- Endpoints de la API, autenticación y autorización por rol.
- Lógica de carga del CSV y su resumen.
- Pantallas del Front.
- CRUD de categorías y subcategorías.
