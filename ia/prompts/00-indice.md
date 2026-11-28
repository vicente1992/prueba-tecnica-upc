# Índice de prompts

Cada archivo registra una unidad de trabajo asistida por IA: el pedido, lo que produjo la herramienta y qué se aceptó, modificó o descartó.

| Archivo | Tema | Archivos que tocó | Estado |
|---|---|---|---|
| `01-agents-md.md` | Instrucciones del repositorio | `AGENTS.md` | Vigente (v3) |
| `02-configuracion-spec-kit.md` | Flujo de Spec Kit | `.specify/`, `.opencode/commands/`, `.specify/memory/constitution.md` | Vigente; el destino de las features cambió después (ver `08`) |
| `03-auditoria-del-plan.md` | Auditoría del plan contra el enunciado y el CSV | `ia/analisis-y-lineamientos.md` (privado), `ia/README.md` | Vigente |
| `04-decisiones-de-autenticacion.md` | Ocho decisiones del desarrollador sobre HU-03 | `ia/planes/specs/003-user-auth/`, `README.md`, `ia/README.md` | Vigente; la decisión 7 se amplió en `09` |
| `05-decisiones-front-react-hook-form.md` | Formularios con `react-hook-form` | `front/components/login-form.tsx`, `front/hooks/use-login-form.ts`, `AGENTS.md` | Vigente |
| `06-skills-del-repositorio.md` | Skills propias del repo | `.agents/skills/repo-gate`, `.agents/skills/ia-decisiones`, `AGENTS.md` | Vigente |
| `07-repositorio-de-catalogo.md` | Repositorios inyectables en la API | `api/src/catalog/`, `api/src/users/`, `AGENTS.md`, `ia/README.md` | Vigente |
| `08-planes-y-speckit.md` | Carpeta de planes y ruta de Spec Kit | `ia/planes/`, `.specify/`, `AGENTS.md` | Vigente |
| `09-decorador-de-roles.md` | `@Roles` como capa sobre la autorización por método | `api/src/authorization/`, `api/src/products/products.controller.ts`, `README.md`, `AGENTS.md` | Vigente |

## Cómo leer un registro

- **Prompt:** el texto del pedido. Cuando se conservó literal se cita tal cual, con sus erratas; cuando no, el archivo lo dice y registra lo que la herramienta recibió.
- **Resultado de la IA:** qué produjo, incluidos los errores que aparecieron después.
- **Decisión:** aceptado, modificado o descartado, siempre con el motivo. Un registro sin descartado está incompleto.

## Nota sobre rutas

`ia/analisis-y-lineamientos.md` es análisis interno y está en `.gitignore`: cuando un prompt lo cita, la ruta no resuelve en un clon del repositorio. Las especificaciones viven en `ia/planes/specs/NNN-slug/`.
