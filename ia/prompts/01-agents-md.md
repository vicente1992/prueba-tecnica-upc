# Prompt 01 — Instrucciones del repositorio (`AGENTS.md`)

**Herramienta:** OpenCode (DeepSeek V4.1 Flash)
**Fecha:** 2026-11-27
**Archivo producido:** `AGENTS.md`

## Prompt

No se conservó el texto literal del pedido. Lo que sigue es el extracto de las instrucciones operativas que se dieron a la herramienta, que es lo que efectivamente recibió:
>
> Create or update `AGENTS.md` for this repository. The goal is a compact instruction file that helps future OpenCode sessions avoid mistakes and ramp up quickly.
>
> - Investigate the repo first: README, manifests, config, CI, and any existing instruction files.
> - Extract the exact commands to build, test (including how to run a single test), and verify the project, and the required command order.
> - Note monorepo boundaries, toolchain quirks, and testing quirks.
> - Exclude generic advice.
> - If `AGENTS.md` already exists, improve it in place instead of replacing it.
> - Ask at most one short question batch if something is genuinely unclear.

## Resultado de la IA

Un archivo con la fuente de verdad (`PruebaTecnica_Productos_UPC.md`), el layout, los comandos por aplicación, las restricciones que cambian el enfoque, las trampas del CSV y las particularidades de las versiones de framework.

## Decisión

- **Aceptado:** la estructura y la mayoría de los hallazgos.
- **Corregido:** dos afirmaciones sobre el dataset se reescribieron por precisión. La IA había escrito que el Id 2 aparecía dos veces sin aclarar que era un duplicado exacto, y describía la colisión del Id 102 con el Id 103 de forma ambigua.
- **Descartado:** ningún contenido, pero se evitó copiar el `AGENTS.md` autogenerado de `front/`, que Next.js reescribe en cada arranque; en su lugar se lo referencia como archivo generado que no debe editarse a mano.

## Actualización (v2) — 2026-11-27

**Prompt:** el mismo de la v1, reejecutado sobre el repositorio ya inicializado.

**Motivo:** el archivo había quedado desactualizado respecto del estado real (el repositorio raíz ya estaba inicializado y la constitución todavía no existía).

### Resultado de la IA

Se conservó la estructura y el contenido verificado de la v1 y se agregaron tres bloques: **Repo state**, **Binding decisions** (derivadas de `.specify/memory/constitution.md` y de `ia/README.md`) y **Skills**.

### Decisión

- **Aceptado:** la corrección del estado de git (repositorio raíz único, `main`, remoto, `api/` sin `.git` propio), las decisiones vinculantes (Prisma, Zod con `StandardSchemaValidationPipe`, el script `load` y no `import`, autorización por permiso, orden HU-01 → HU-03 → HU-02 → HU-04) y la nota de que `ia/planes/specs/` todavía no existe.
  *(Superado el mismo día: la autorización quedó por método HTTP con `@Roles` encima — ver `09-decorador-de-roles.md` — y `ia/planes/specs/` existe con las features 001–006 — ver `08-planes-y-speckit.md`.)*
- **Corregido:** se agregó la trampa de la fila 118 (rechazo por cantidad de columnas ≠ 9, no por comas) que la v1 solo mencionaba de pasada.
- **Detectado, decisión reservada al autor:** el `.env` que el enunciado (§10) y la constitución piden versionar sigue listado en `.gitignore` y hoy no está trackeado. Los tres archivos `.env` tienen los mismos valores que sus `.env.example`, así que versionarlos no expone credenciales; la decisión quedó en manos del autor y no se aplicó por iniciativa propia. (Resuelto y revertido el mismo día: el autor eligió primero versionar los tres `.env` y después sacarlos del repositorio, dejando los valores de ejemplo en los `.env.example`.)
- **Descartado:** el número de versión de pnpm como dato fijo (depende de la máquina); se documenta solo el lockfile v9.
