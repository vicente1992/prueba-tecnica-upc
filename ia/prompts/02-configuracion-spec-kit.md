# Prompt 02 — Configuración de Spec Kit

**Herramienta:** OpenCode (DeepSeek V4.1 Flash)
**Fecha:** 2026-11-27
**Archivos producidos:** `.specify/`, `.opencode/commands/`, sección de Spec Kit en `AGENTS.md`, `.specify/memory/constitution.md`

## Prompt

> Quiero configurar el flujo de spec kit en este proyecto como está en `/Users/mac/Developer/personal/extrapago`

## Resultado de la IA

- Instaló `uv` y `specify-cli` 1.4.5 e inicializó Spec Kit con integración `opencode`, scripts `sh` y las extensiones `git` y `agent-context`.
- Consolidó el repositorio: el proyecto tenía un `.git` vacío dentro de `api/` y la raíz no era un repositorio, así que un flujo que crea ramas por feature no podía funcionar.
- Documentó el orden de comandos y los artefactos esperados.

## Decisión

- **Aceptado:** la instalación, las extensiones `git` y `agent-context`, y el flujo por features.
- **Descartado:** la extensión `e2e` del proyecto de referencia (Playwright MCP). Es específica de ese proyecto y este no tiene harness E2E.
- **Descartado:** copiar la constitución del proyecto de referencia. Se redactó una propia a partir del enunciado y del plan de análisis.
- **Corregido:** el `.git` vacío de `api/` no se borró, se movió a un respaldo temporal, para no destruir historial si existía.

## Estado

El flujo sigue vigente con un cambio posterior: las features nuevas se crean en `ia/planes/specs/`, porque los seis resolvers de `.specify/` se parchearon a esa ruta. Ver `08-planes-y-speckit.md`.
