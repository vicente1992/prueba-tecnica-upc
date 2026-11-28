# Research: Gestión de productos (CRUD)

**Feature**: `006-product-crud` | **Date**: 2026-11-27

## Contexto de partida

Cuatro piezas ya existen y condicionan las decisiones:

1. `api/src/catalog/queries/catalog-queries.ts` tiene `listProducts`, `findProductById`, `listCategories` y `listSubcategories`, con `toIsoUtc` y `normalizeCode`; las cuatro están probadas contra la base real.
2. `api/src/authorization/write-access.guard.ts` resuelve el permiso por método: `GET`, `HEAD` y `OPTIONS` pasan; el resto exige `admin` y devuelve `403 FORBIDDEN` a `manager`. Está probado con una ruta de sondeo.
3. El `ValidationPipe` global (`whitelist`, `transform`) y `ContractExceptionFilter` ya están registrados en `bootstrap.ts`: un `400` conserva la lista de mensajes, un `401`/`403` se normaliza y cualquier otro `HttpException` pasa su cuerpo tal cual.
4. El Front ya tiene `authorizedFetch`, el guard de sesión con el rol, el listado con sus estados y `products-table.tsx` sin columna de acciones (la feature 005 reservó ese lugar para esta historia).

## Decisiones

### D1 — La escritura vive en `catalog/writes`; la superficie HTTP en `products/`

**Decision**: agregar `createProduct`, `updateProduct` y `deleteProduct` a `api/src/catalog/writes/product-writes.ts`, con sus tipos en `product-write-types.ts`. El controlador y el servicio viven en `api/src/products/`, junto a las rutas de lectura.

**Rationale**: replica la separación que la feature 005 ya probó para lectura. `catalog/` concentra las operaciones sobre las tablas del catálogo y una suite las ejercita contra la base; `products/` valida la entrada, resuelve el usuario y traduce resultados a HTTP. Duplicar el acceso a Prisma dentro de `products/` daría dos maneras de escribir la misma tabla.

**Alternatives considered**:
- Todo dentro de `products/products.service.ts`: menos archivos, pero el servicio HTTP mezclaría validación de transporte con reglas de persistencia y la suite de catálogo dejaría de cubrir la escritura.
- Un repositorio por entidad: capa nueva sin problema que resolver; Prisma ya es el repositorio.

### D2 — La petición usa `subCategoryCode`; la respuesta mantiene `subcategoryCode`

**Decision**: el cuerpo de escritura declara `upcCode`, `upcDescription`, `categoryCode` y `subCategoryCode`, tal como los nombra el enunciado. Las respuestas reutilizan `ProductListItem`/`ProductDetail` de la feature 005, que usan `subcategoryCode`.

**Rationale**: el contrato de entrada pertenece a esta historia y el enunciado fija el nombre `subCategoryCode`; el contrato de salida ya está publicado y consumido por el listado y el detalle. Renombrar la salida rompería la pantalla existente sin beneficio. La asimetría se documenta en `contracts/products-write-api.md`, README e `ia/README.md`.

**Alternatives considered**:
- Aceptar los dos nombres en la petición: duplica la validación y deja dos formas de enviar lo mismo.
- Renombrar la salida a `subCategoryCode`: rompe la feature 005 y obliga a tocar tabla, detalle y guardas de tipo.

### D3 — Forma con `class-validator`; consistencia referencial en el servicio

**Decision**: un único `ProductWriteDto` (usado por `POST`, `PUT` y `PATCH`) valida la forma: `upcCode` con `/^\d{12}$/`, `categoryCode` y `subCategoryCode` no vacíos, `upcDescription` opcional y de tipo texto. La existencia de la subcategoría y su pertenencia a la categoría declarada se comprueban en el servicio.

**Rationale**: el `ValidationPipe` global ya traduce decoradores a `400` con la lista de campos inválidos, que el Front muestra tal cual. La consistencia referencial necesita una consulta a la base y no es expresable con decoradores. Los mensajes de los decoradores se escriben en español y nombran el campo (`upcCode`, `categoryCode`, `subCategoryCode`), que es exactamente lo que exige el criterio 4.

**Alternatives considered**:
- Validar todo en el servicio: se pierde el `whitelist` y el `400` deja de ser uniforme.
- Un pipe a medida: repite lo que el `ValidationPipe` ya hace.

### D4 — UPC duplicado: pre-chequeo y red de seguridad en la restricción

**Decision**: antes de escribir se busca el `upcCode`; si existe en otro producto, se responde `409 UPC_ALREADY_EXISTS` sin tocar la base. Además, la violación de unicidad de Prisma (`P2002`) se captura y se traduce al mismo `409`.

**Rationale**: el pre-chequeo da el mensaje claro en el caso normal; la restricción `UNIQUE` sigue siendo la autoridad ante una carrera entre dos peticiones. Se detecta `P2002` inspeccionando el `code` del error capturado como `unknown`, sin depender de la clase exportada por el cliente generado.

**Alternatives considered**:
- Sólo capturar `P2002`: funciona, pero deja el caso normal en manos de una excepción de base.
- Sólo pre-chequear: una carrera terminaría en `500`.

### D5 — La auditoría la impone el servidor

**Decision**: en la creación, el servidor escribe `dateAdded` y `updatedDate` con el reloj de la base, y `addedBy`/`modifiedBy` con el `username` de la sesión. En la edición refresca `updatedDate` y `modifiedBy`, y conserva `dateAdded` y `addedBy`. Los campos de auditoría que lleguen en el cuerpo se descartan por `whitelist`.

**Rationale**: el principio IV y la integridad del catálogo exigen que el cliente no pueda falsear quién creó o modificó un producto ni cuándo. El enunciado pide enviarlos "tal como el usuario los ve"; la desviación se documenta y la pantalla los muestra en modo lectura al editar.

**Alternatives considered**:
- Aceptar las fechas y el autor del cuerpo: un cliente podría antedatar o suplantar.
- Rechazar con `400` si llegan: castiga un envío que no cambia el resultado y agrega un caso de error que nadie pidió.

### D6 — `PUT` y `PATCH` comparten cuerpo y handler

**Decision**: ambos verbos sobre `/products/:id` reciben `ProductWriteDto` y ejecutan la misma actualización de los campos editables (`upcCode`, `upcDescription`, subcategoría y categoría declarada). Responden `200` con `ProductDetail`.

**Rationale**: el enunciado pide "actualizar" sin distinguir semánticas parciales, y el formulario siempre envía el producto completo. Dos handlers distintos para el mismo cuerpo obligarían a mantener dos validaciones y dos pruebas.

**Alternatives considered**:
- `PATCH` parcial con `PartialType`: agrega la pregunta de qué significa enviar sólo la categoría, que no tiene respuesta útil sin la subcategoría.

### D7 — Borrado con `DELETE`, `204` y `404` para inexistentes

**Decision**: `DELETE /products/:id` usa `ProductIdPipe`; si el producto no existe responde `404 PRODUCT_NOT_FOUND`, si existe lo elimina y responde `204` sin cuerpo. `GET /products/:id/delete` no se registra y sigue respondiendo `404`.

**Rationale**: un enlace que borra se dispara con sólo abrirlo o precargarlo, y el enunciado ya permitía resolverlo como `DELETE` (decisión registrada en `ia/README.md`). `deleteMany` con conteo evita depender de una excepción de Prisma para distinguir "no existía".

**Alternatives considered**:
- Implementar `GET .../delete`: viola la postura de seguridad ya documentada.
- `200` con el producto borrado: el Front no necesita el cuerpo y `204` expresa el resultado exacto.

### D8 — Rutas de categorías en un módulo propio, reutilizando las consultas

**Decision**: crear `api/src/categories/` con `GET /categories` y `GET /categories/:categoryCode/subcategories`, servidas a `admin` y `manager`. Devuelven `CategorySummary[]` y `SubcategorySummary[]`; un código desconocido devuelve `[]`, no `404`.

**Rationale**: son listas para poblar desplegables, no recursos que el formulario consulte por identidad; un código inexistente en un filtro es una lista vacía. Las consultas ya existen y están probadas, así que el módulo sólo las expone. Administrar categorías queda fuera de alcance, como pide el enunciado.

**Alternatives considered**:
- Colgarlas de `products/`: mezcla recursos y obliga a que el controlador de productos sepa de categorías.
- Responder `404` a un código desconocido: el formulario tendría que distinguir "no hay subcategorías" de "la categoría no existe" sin poder corregir nada.

### D9 — Modal con `<dialog>` nativo

**Decision**: `product-form-modal.tsx` y `delete-product-dialog.tsx` usan el elemento `<dialog>` con `showModal()` desde un efecto; `Esc` dispara `cancel` y cierra sin guardar; al cerrar, el foco vuelve al botón que abrió.

**Rationale**: el navegador ya implementa foco atrapado, backdrop, cierre con `Esc` y semántica de diálogo. Reimplementarlo con `div` + `aria-modal` + trampa de foco manual es más código y más formas de equivocarse. El caso de borde de accesibilidad del spec queda cubierto sin dependencias nuevas.

**Alternatives considered**:
- Una librería de modales: dependencia nueva para algo que la plataforma resuelve.
- Una ruta `/products/new`: el usuario pidió explícitamente el formulario en la misma pantalla.

### D10 — Formulario con `react-hook-form`; subcategorías dependientes de la categoría

**Decision**: `use-product-form.ts` concentra el formulario (`register`, `handleSubmit`, `formState.errors`, `formState.isSubmitting`), la carga de categorías y la carga de subcategorías al elegir categoría. Al cambiar de categoría se limpia `subCategoryCode` y se deshabilita el desplegable hasta que la lista llegue. En modo edición el formulario se precarga con el producto.

**Rationale**: es la convención obligatoria del proyecto y la referencia es `login-form.tsx`. La limpieza evita el estado inválido que el propio spec describe (subcategoría de otra categoría). El hook no devuelve JSX; el modal sólo renderiza.

**Alternatives considered**:
- `useState` por campo: prohibido por la convención.
- Cargar todas las subcategorías de una vez: obliga a filtrar en el cliente y pierde la validación de pertenencia que ya da el servidor.

### D11 — Pre-chequeo de duplicado contra el listado ya cargado

**Decision**: al enviar, el hook compara el `upcCode` con los productos del listado, excluyendo el propio producto cuando se edita, y marca el campo con `setError` sin llamar al API. El `409` del servidor se muestra igual sobre el campo.

**Rationale**: el criterio 5 pide exactamente eso y el listado ya está en memoria. No reemplaza la autoridad del servidor: el `409` sigue siendo la respuesta definitiva ante una carrera o un listado desactualizado.

**Alternatives considered**:
- Consultar un endpoint de disponibilidad: una ruta nueva para un dato que ya está en pantalla.

### D12 — El Front necesita el código de error `conflict`

**Decision**: agregar `'conflict'` a `ApiErrorCode`, su mensaje (`Ese código UPC ya existe.`) y un handler `409` en `classifyResponse`. El formulario lo asocia al campo `upcCode`.

**Rationale**: hoy un `409` cae en `null` y `authorizedFetch` lo convierte en `server-error`, que diría "El servidor no pudo completar la operación" cuando el servidor respondió correctamente qué pasó. El `Record<ApiErrorCode, string>` obliga a completar el mensaje.

**Alternatives considered**:
- Reusar `validation`: pierde el matiz de "ya existe" que el criterio pide mostrar.

### D13 — Refresco por recarga del listado, sin estado optimista

**Decision**: después de crear, editar o eliminar, la pantalla vuelve a pedir `GET /products` y actualiza la tabla con la respuesta; mientras tanto muestra el estado de carga existente. El modal se cierra sólo cuando la mutación respondió bien.

**Rationale**: el listado es la fuente de verdad y una sola recarga de 109 filas es barata. Evita mantener dos representaciones del catálogo y cumple el criterio de que la confirmación muestre el listado actualizado.

**Alternatives considered**:
- Insertar o parchear la fila en memoria: más código y riesgo de divergencia con el orden y las fechas del servidor.

## Resumen de riesgos

| Riesgo | Mitigación |
|---|---|
| La prueba de "la edición refresca `updatedDate`" falla por la precisión de segundos de `Timestamptz(0)` | La suite espera poco más de un segundo antes de editar y lo deja comentado en el nombre de la prueba; se documenta en el contrato |
| Dos escrituras simultáneas con el mismo UPC | El pre-chequeo no es autoridad: la violación `P2002` se traduce al mismo `409` |
| El cuerpo trae categoría y subcategoría incoherentes armado a mano | La consistencia se valida en el servicio, no en el formulario |
| Las suites e2e ensucian el catálogo | Los UPC de prueba usan el prefijo reservado `9900000000` y se eliminan en `afterAll` |
| Un `manager` ve controles por un error del Front | La guarda rechaza toda escritura con `403`; la visibilidad es sólo ayuda visual y el spec lo prueba con una petición fabricada |
| El aviso "las rutas de escritura llegan con HU-02" queda visible en el panel | Se retira en `session-summary.tsx` y `use-session-summary.ts` como parte del cierre de la historia |
