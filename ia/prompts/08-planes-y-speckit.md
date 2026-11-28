# Prompt 08 — Carpeta de planes y destino de Spec Kit

**Herramienta:** OpenCode (DeepSeek V4.1 Flash)
**Fecha:** 2026-11-27
**Archivos producidos:** `ia/planes/` (migración de `specs/` y de `plan-repositorios.md`), parches en `.specify/scripts/bash/create-new-feature.sh`, `.specify/extensions/git/scripts/bash/create-new-feature-branch.sh`, `.specify/extensions/git/scripts/python/create_new_feature_branch.py`, `.specify/extensions/agent-context/scripts/python/update_agent_context.py`, `.specify/extensions/agent-context/scripts/bash/update-agent-context.sh`, `.specify/extensions/agent-context/scripts/powershell/update-agent-context.ps1`, `.specify/feature.json`

## Prompt

> Si,a delanta tamvbien paras los @specs/ a la carppeta de planes y ajustar speckit para que cree los proximos specs en esa carpeta

## Resultado de la IA

- Confirmó que el enunciado pide una carpeta `ia/planes/` y que hoy los planes viven en `specs/`, fuera de `ia/`.
- Verificó que Spec Kit 1.4.5 **no** trae una opción para la raíz de las especificaciones: `init-options.json` no tiene clave y `SPECIFY_FEATURE_DIRECTORY` sólo sobrescribe la feature activa, no el directorio padre.
- Localizó la raíz `specs` escrita a mano en seis lugares: dos scripts bash de creación de feature, el gemelo Python de la extensión `git`, el escáner de `agent-context` en Python, el mismo escáner embebido en su script bash y el equivalente PowerShell.
- Propuso mover a `ia/planes/specs/` conservando un subdirectorio `specs` para que la raíz de Spec Kit siga siendo un único directorio, parchear esos seis resolutores y reescribir de una sola pasada las referencias documentales, para no prefijar dos veces la ruta nueva.

## Decisión

- **Aceptado:** mover `specs/` a `ia/planes/specs/` y `ia/plan-repositorios.md` a `ia/planes/plan-repositorios.md`. Deja una sola carpeta de planes dentro de `ia/`, que es lo que el enunciado nombra.
- **Aceptado:** parchear los seis resolutores a la ruta literal, con `SPECIFY_SPECS_DIR` como escape en los dos scripts bash. Es la única forma de que `/speckit.specify` cree la próxima feature en la carpeta nueva sin reimplementar el CLI.
- **Aceptado:** actualizar `.specify/feature.json`, la constitución, las plantillas, los comandos de `.opencode/` y las menciones en `AGENTS.md` e `ia/README.md`, en el mismo movimiento.
- **Modificado:** la propuesta inicial de la IA dejaba los planes en `specs/` y agregaba un enlace simbólico desde `ia/planes/specs`. Se descartó al comprobar que `.specify/init-options.json` fija `allow_symlinks: false` y que un symlink no sobrevive igual en un clon nuevo o en Windows; el movimiento real no tiene ese riesgo.
- **Descartado:** mover los `NNN-slug` directamente a `ia/planes/` sin subdirectorio. La raíz de Spec Kit pasaría a contener `plan-repositorios.md` y los `create-new-feature.sh` tendrían que distinguir archivos de features; un `specs/` intermedio mantiene el patrón que el CLI espera.
- **Descartado:** agregar una clave nueva a `init-options.json` a la espera de que el CLI la lea. No existe en 1.4.5 y quedaría como configuración que no hace nada, que es peor que un parche explícito.
- **Descartado:** copiar en vez de mover. Dos fuentes de verdad para el mismo plan y una carpeta vieja que se desincroniza en la primera edición.
