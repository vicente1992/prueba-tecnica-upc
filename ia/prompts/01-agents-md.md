# Prompt 01 — Instrucciones del repositorio (`AGENTS.md`)

**Herramienta:** OpenCode (DeepSeek V4.1 Flash)
**Fecha:** 2026-11-27
**Archivo producido:** `AGENTS.md`

## Prompt

> Extracto de las instrucciones operativas del prompt utilizado:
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
