# Research: Carga inicial del catálogo

**Feature**: `002-catalog-initial-load` | **Date**: 2026-11-27

Decisiones que resuelven los desconocidos del plan. Cada una descarta alternativas concretas, no genéricas.

## R1 — Parser CSV: `csv-parse`

**Decisión**: `csv-parse` en modo síncrono, con `columns: false` y `relax_quotes: false`.

**Rationale**: el archivo tiene comas dentro de comillas (fila 109) y comillas escapadas (fila 110). El parser las resuelve y, además, informa el número de campos reales por registro, que es justo lo que hace falta para rechazar por estructura. `relax_quotes: false` es deliberado: una comilla mal formada debe romper, no adivinar.

**Alternativas descartadas**: `split(',')` (rompe 109, 110 y 118); `papaparse` (correcto, pero su API está pensada para navegador y agrega peso sin beneficio en Node); parser propio (reinventa el manejo de comillas y escapes, y ahí es donde se pierden filas).

## R2 — Dos niveles: `import_rows` crudo + catálogo limpio

**Decisión**: toda fila se escribe primero en `import_rows` con `line_number`, `raw`, `status` y `errors`; solo las válidas y ganadoras se insertan en el catálogo.

**Rationale**: FR-004 exige que ninguna fila desaparezca sin rastro, y la nota del enunciado pide cargar "todas las filas tal como vienen". Guardar el crudo permite responder en la defensa qué pasó con cada línea, sin ensuciar las tablas consultables.

**Alternativas descartadas**: log a consola (se pierde y no es consultable); rechazar la carga entera al primer error (contradice "no queremos perder ningún registro" y deja 111 filas válidas sin cargar); cargar todo con valores nulos (viola NOT NULL y uniqueness de UPC).

## R3 — Una sola transacción con bloqueo de aviso

**Decisión**: toda la carga corre dentro de `prisma.$transaction`, y la primera sentencia es `SELECT pg_advisory_xact_lock(hashtext('catalog_initial_load'))`.

**Rationale**: FR-011 pide que una carga interrumpida no deje el catálogo a medias, y el caso borde de dos cargas simultáneas pide que no se duplique nada. El advisory lock serializa por clave sin crear una tabla de bloqueos; se libera solo al terminar la transacción.

**Alternativas descartadas**: `SERIALIZABLE` (reintentos y errores de serialización en un proceso por lotes que nadie observa); tabla de "cargas en curso" (estado que hay que limpiar si el proceso muere); sin bloqueo (dos ejecuciones simultáneas chocan en `import_rows.line_number` y en el UNIQUE del UPC, y el mensaje que ve el operador es un error de base en vez de un resumen).

## R4 — Duplicados: gana el `UpdatedDate` más reciente

**Decisión**: tras validar cada fila, agrupar por UPC normalizado. Si hay más de una fila, sobrevive la de `UpdatedDate` mayor; empate se resuelve por la última línea del archivo. Las demás quedan `duplicate`.

**Rationale**: FR-018 lo pide explícitamente. Con los datos reales colapsa el duplicado exacto (Id 2) y el par con productos distintos (Id 50), y deja 109 productos únicos desde 111 filas válidas.

**Alternativas descartadas**: quedarse con la primera (descarta el dato más reciente sin justificación); rechazar ambas filas (pierde un producto que el archivo sí tiene); insertar las dos y dejar que el UNIQUE falle (convierte un caso previsto en error fatal).

## R5 — Membresía subcategoría → categoría derivada del archivo

**Decisión**: el primer par (categoría, subcategoría) válido que aparece define el padre. Toda fila posterior con la misma subcategoría y otra categoría se rechaza como `subcategoria_no_pertenece`.

**Rationale**: el archivo no trae el árbol, solo códigos por fila. FR-008 pide rechazar la clasificación inconsistente, y el caso real es la fila 112 (`BEB` + `LAC-LEC`). Derivar del archivo mantiene la carga autocontenida, sin una tabla de referencia inventada.

**Alternativas descartadas**: hardcodear el árbol (inventa información y se rompe si el archivo cambia); preferir la categoría de la fila con fecha más nueva (deja que un error de tipeo mueva una subcategoría de rubro); crear la subcategoría dos veces (imposible: `code` es PK).

## R6 — Idempotencia: `upsert` de `import_rows`, `createMany` con `skipDuplicates` en el catálogo

**Decisión**: `import_rows` se escribe con `upsert` por `line_number` (para que la segunda ejecución actualice el estado en vez de violar el UNIQUE). Categorías, subcategorías y productos se insertan con `createMany({ skipDuplicates: true })`, y el resumen informa cuántos se crearon realmente.

**Rationale**: FR-010 y SC-004 piden cero duplicados y +0 en la segunda ejecución. `skipDuplicates` permite distinguir "creado" de "ya estaba" con el conteo que devuelve la operación, sin consultar antes.

**Alternativas descartadas**: `upsert` producto por producto (120 round-trips y reescribe descripciones que el operador pudo haber editado); `TRUNCATE` + recarga (destruye datos y viola FR-016, que pide conservar la clasificación); contar antes con `count()` (condición de carrera entre el conteo y el insert).

## R7 — Fechas del archivo: se validan, no se aplican

**Decisión**: `DateAdded` y `UpdatedDate` se validan (existencia real y formato `YYYY-MM-DDTHH:mm:ssZ`) porque FR-005 lo exige para aceptar la fila, pero no se escriben en el producto: las asignan la base y sus triggers.

**Rationale**: la base es dueña de las fechas desde `001-database-setup` (FR-017 de esa feature). `UpdatedDate` igual se usa para dirimir duplicados, así que la validación no es decorativa. `UpdatedDate` anterior a `DateAdded` se acepta y se registra como advertencia, según el caso borde de la spec.

**Alternativas descartadas**: aplicar las fechas del archivo (rompe la regla de auditoría ya ratificada y la desvía del criterio 7 de HU-02 sin necesidad); no validarlas (una fila con `2026-02-30` entraría al catálogo cuando el requisito pide rechazo).

## R8 — Normalización de códigos

**Decisión**: `trim` en todos los campos; `CategoryCode` y `SubCategoryCode` a mayúsculas; `UpcCode` sin espacios, y se rechaza si no cumple `^\d{12}$` después de normalizar.

**Rationale**: el archivo trae `lac`/`lac-yog` (fila 108), espacios alrededor del UPC (fila 107), `4.24E+11` (fila 104) y `32871O122691` (fila 105). Normalizar antes de comparar evita categorías duplicadas por mayúsculas (FR-015) y no "corrige" un dato que el negocio no autorizó corregir.

**Alternativas descartadas**: normalizar a minúsculas (las claves del negocio se leen en mayúsculas en el enunciado); reemplazar `O` por `0` en el UPC (adivina un dígito y puede crear un código válido que no existe); descartar la fila por espacios (el espacio no cambia el identificador).

## R9 — Resumen: JSON a stdout, exit code 0 con rechazos

**Decisión**: el resumen se imprime como JSON (una línea para máquinas) más un resumen legible. Sale con código 0 aunque haya filas rechazadas, y con 1 solo ante un fallo de infraestructura (archivo ilegible, base caída, transacción abortada).

**Rationale**: un rechazo es un resultado previsto y contabilizado, no un fallo del proceso; devolver 1 haría fallar un `db:setup` correcto y taparía el error real. El JSON permite que un script verifique SC-003 sin parsear texto.

**Alternativas descartadas**: solo texto (imposible de verificar automáticamente); exit 1 con rechazos (rompe cualquier encadenamiento); volcar las 120 filas a la salida (ilegible en la defensa).

## R10 — Ubicación del comando y ruta del archivo

**Decisión**: script `load` en `api/package.json` → `tsx src/load/cli.ts`. Ruta por defecto `../data/productos.csv` relativa al directorio del paquete (pnpm ejecuta con `cwd` en `api/`), con override por `CATALOG_CSV_PATH`.

**Rationale**: el nombre `load` esquiva el builtin `pnpm import`, que genera `pnpm-lock.yaml` y taparía el script. La ruta relativa fija funciona porque pnpm siempre ejecuta desde la raíz del paquete; el override permite que las pruebas e2e usen un fixture propio sin tocar el archivo oficial.

**Alternativas descartadas**: `npm run import` (builtin de pnpm); resolver con `import.meta.url` subiendo cuatro niveles (frágil ante cualquier movimiento de `src/`); ruta absoluta (no sobrevive al clone del evaluador).
