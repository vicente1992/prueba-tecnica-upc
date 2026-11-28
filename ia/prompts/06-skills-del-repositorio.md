# Prompt 06 — Skills propias del repositorio

**Herramienta:** OpenCode (DeepSeek V4.1 Flash)
**Fecha:** 2026-11-27
**Archivos producidos:** `.agents/skills/repo-gate/SKILL.md`, `.agents/skills/ia-decisiones/SKILL.md`, sección de Skills en `AGENTS.md`

## Prompt

> Revisa el archivo AGENTS.md y dime del contenido que tiene que se pueda convertir en skills

## Resultado de la IA

- Separó el contenido declarativo del repositorio (decisiones vinculantes, rutas, estado, restricciones de entrega) del contenido procedimental que se repite en cada unidad de trabajo.
- Identificó cuatro candidatos y creó los dos de mayor uso: `repo-gate` (comandos y trampas del gate por unidad de trabajo en `api/` y `front/`) e `ia-decisiones` (dónde y cómo se registra una decisión en `ia/`).
- Registró ambas en `AGENTS.md` y en el índice `.atl/skill-registry.md`.

## Decisión

- **Aceptado:** `repo-gate`, porque se ejecuta en cada unidad de trabajo y sus trampas (pnpm vs npm, `oxlint` vs eslint, e2e contra una base compartida) se pisan sin la skill.
- **Aceptado:** `ia-decisiones`, porque `ia/` es 15 % de la nota y el criterio estaba repartido entre `AGENTS.md`, `ia/README.md` y `ia/prompts/`.
- **Descartado:** `front-convenciones`. Las reglas del Front siguen en `AGENTS.md`, que hoy se lee completo; extraerlas duplica el contenido y crea una segunda fuente que se desincroniza. Se retoma cuando el archivo deje de leerse entero.
- **Descartado:** `carga-catalogo`. El loader ya está implementado y probado; una skill sin cambios al import no tiene disparador real.
- **Descartado:** una skill del flujo Spec Kit. Los comandos ya viven en `.opencode/commands/`; solo el arranque que no está en el `PATH` (`uvx --from specify-cli specify …`) valía la pena, y eso cabe en una línea.
- **Corregido:** `AGENTS.md` describía las 13 skills de `.agents/skills/` como todas ajenas y fijadas por `skills-lock.json`; la fila ahora distingue el vendor del contenido propio.
