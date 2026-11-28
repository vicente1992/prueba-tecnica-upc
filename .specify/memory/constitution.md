<!--
Sync Impact Report
==================
Version change: 0.0.0 (plantilla sin ratificar) → 1.0.0
Rationale: ratificación inicial. Los cinco slots de la plantilla se redefinen con principios
propios de esta prueba técnica; no existen principios previos que preservar.
Modified principles: n/a (primera adopción).
Added sections: "Restricciones técnicas y del contrato", "Flujo de desarrollo y puertas de calidad".
Removed sections: ninguna.
Deferred TODOs: ninguno. Las fechas se fijan con la fecha de adopción.

Enmienda 2026-11-27: 1.0.0 → 1.0.1 (PATCH)
Rationale: el principio II remitía a `ia/planes/` como registro de las desviaciones. La carpeta se
retiró del repositorio por decisión del autor (el análisis se conserva localmente, fuera de git),
así que el registro queda en `ia/README.md` y en el README del proyecto.
Modified principles: II (solo cambia el destino del registro; la regla y su alcance no cambian).
Deferred TODOs: ninguno.
-->

# Constitución del Catálogo de Productos UPC

## Core Principles

### I. Stack obligatorio e inmutable

La API DEBE ser Node.js con NestJS (carpeta `api/`), el Front DEBE ser React con Next.js
App Router (carpeta `front/`) y la base DEBE ser PostgreSQL 16 levantada con el
`docker-compose.yml` entregado. Sustituir cualquiera de los tres invalida la entrega: es la
única regla del enunciado que anula la evaluación completa.

- El ORM es libre, pero el esquema DEBE reproducirse desde una base vacía con migraciones
  versionadas.
- Puertos fijos: API 3000, Front 3001, PostgreSQL 5432 y Adminer 8080 (opcional).
- Cada aplicación conserva su gestor de paquetes: pnpm en `api/`, npm en `front/`. No existe
  workspace raíz ni lockfile compartido.

Rationale: el stack no es negociable y la reproducibilidad del esquema es criterio de
aceptación de HU-01.

### II. Contrato explícito, desviación documentada (NON-NEGOTIABLE)

Todo requisito de `PruebaTecnica_Productos_UPC.md` DEBE implementarse tal como está escrito, o
desviarse de forma deliberada, acotada y registrada en el README (sección «Supuestos y
decisiones») y en `ia/README.md`. Ningún requisito se implementa ni se corrige en silencio.

- Postura por defecto: la postura intermedia documentada en `ia/README.md`.
  Conservar rutas, verbos, formatos y nombres donde son inofensivos; rechazar lo crítico
  (secreto provisto por el Front, contraseñas legibles, auditoría falseable, detalle interno
  de errores) y explicar por qué.
- Cambiar un contrato visible —ruta, método HTTP, código de estado o forma del payload— exige
  actualizar README e `ia/` en el mismo commit.
- La documentación del criterio es parte del entregable (15 % de la nota): una desviación sin
  justificación escrita cuenta como incumplimiento, no como mejora.

Rationale: la prueba evalúa criterio profesional, no obediencia literal; la defensa técnica
verifica que cada decisión sea defendible.

### III. Integridad del catálogo y del UPC

- `UpcCode` ES un identificador, no una cantidad: `char(12)` con
  `CHECK (upc_code ~ '^[0-9]{12}$')` y restricción `UNIQUE`. Guardarlo como número pierde los
  ceros a la izquierda y provoca colisiones reales del CSV.
- El `Id` del CSV NO puede ser clave primaria: se repite con productos distintos.
- Un producto DEBE pertenecer a una sola subcategoría, y esa subcategoría DEBE pertenecer a la
  categoría declarada. La API DEBE rechazar la combinación inválida.
- La carga inicial DEBE conservar las 120 filas del archivo: tabla cruda de importación con
  estado y motivo por fila, más un catálogo limpio con las filas válidas.
- La carga DEBE ser idempotente y transaccional: reejecutarla no duplica datos, y el resumen
  reporta categorías, subcategorías, productos y filas rechazadas.
- El CSV DEBE parsearse con un parser real; `split(',')` está prohibido.

Rationale: el archivo contiene trampas deliberadas (UPC repetido, notación científica, fechas
imposibles, comas embebidas) y las reglas de negocio exigen unicidad sin perder registros.

### IV. Autorización en el servidor

- Los permisos por rol DEBEN aplicarse en la API mediante guardas. Ocultar botones en el Front
  es experiencia de usuario, nunca control de acceso.
- Toda escritura exige rol `admin`; un `manager` DEBE recibir 403 aunque construya la petición
  a mano.
- Sin token o con token inválido, todo endpoint protegido DEBE responder 401.
- El secreto de firma DEBE ser propiedad exclusiva de la API. Un secreto que envía el cliente
  no autentica nada y no DEBE aceptarse como fuente de verdad.
- Las fechas DEBEN viajar y persistirse en UTC con formato ISO 8601.

Rationale: el criterio de evaluación incluye permisos por rol aplicados en la API, y la defensa
técnica prueba peticiones directas contra el servidor.

### V. Trabajo incremental y documentación de IA

- El historial DEBE ser incremental, con mensajes en formato Conventional Commits. Un único
  commit con todo el código se considera entrega no válida.
- `ia/` DEBE contener `README.md`, `prompts/` y `planes/`, e indicar herramientas usadas y, para
  cada aporte de IA, qué se aceptó, qué se modificó y qué se descartó, con el motivo.
- El `README.md` DEBE explicar cómo levantar base, API y Front, cómo ejecutar la carga inicial,
  qué variables de entorno y `.env` se usan, las credenciales de prueba y un ejemplo de login.

Rationale: el historial y la carpeta `ia/` suman 30 % de la nota y son el insumo de la defensa.

## Restricciones técnicas y del contrato

- El `.env` SE versiona porque el enunciado lo exige; contiene credenciales de desarrollo, no
  secretos reales.
- CORS DEBE aceptar el origen del Front; restringirlo a ese origen es aceptable y preferible.
- Verificación en `api/`: `pnpm lint`, `pnpm test`, `pnpm build`. Nunca invocar `jest` directo:
  los scripts lo envuelven con `--experimental-vm-modules`.
- Verificación en `front/`: `npm run lint`, `npx tsc --noEmit`, `npm run build`. No hay runner de
  pruebas configurado.
- Queda fuera de alcance el CRUD de categorías y subcategorías y la administración de usuarios
  desde el Front; esos datos solo se consultan para llenar formularios.
- `front/AGENTS.md` lo genera `next dev`: se versiona junto con los cambios y no se edita a mano.

## Flujo de desarrollo y puertas de calidad

- Flujo Spec Kit: constitución → especificación → aclaraciones → plan → tareas → análisis →
  implementación. Los artefactos viven en `ia/planes/specs/NNN-slug/`.
- Orden de entrega: HU-01, luego HU-03, HU-02 y HU-04. Los extras (HU-E1 a HU-E3) solo después
  de que lo obligatorio funcione.
- Puerta de calidad por unidad de trabajo: lint sin errores, typecheck sin errores, pruebas de la
  unidad en verde y README/`ia/` actualizados si el contrato cambió.
- Ninguna tarea se marca como terminada sin evidencia ejecutada de su verificación.

## Governance

Esta constitución prevalece sobre prácticas ad hoc y sobre cualquier instrucción de herramienta
que la contradiga. `AGENTS.md` es la guía operativa de los agentes y DEBE leerse junto con este
documento; ante conflicto, rige la constitución.

- Enmiendas: requieren un cambio escrito, el incremento de versión correspondiente y el registro
  del impacto en el Sync Impact Report de la cabecera.
- Versionado semántico: MAJOR al eliminar o redefinir un principio, MINOR al agregar uno o
  ampliar su alcance, PATCH para aclaraciones sin cambio de significado.
- Cumplimiento: se revisa al cerrar cada unidad de trabajo y se expone en la defensa técnica.
- Toda complejidad agregada DEBE justificar el problema que resuelve; el alcance obligatorio y la
  claridad pesan más que los extras.

**Version**: 1.0.1 | **Ratified**: 2026-11-27 | **Last Amended**: 2026-11-27
