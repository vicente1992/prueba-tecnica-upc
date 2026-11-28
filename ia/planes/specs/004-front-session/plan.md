# Implementation Plan: Sesión de usuario en el Front

**Branch**: `004-front-session` | **Date**: 2026-11-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `ia/planes/specs/004-front-session/spec.md`

## Summary

Construir en `front/` la mitad cliente de HU-03: una pantalla de acceso que consume `POST /auth/login`, guarda la credencial en `localStorage`, la adjunta en `Authorization: Bearer` en toda petición y ofrece cierre de sesión. El área privada de esta entrega es un destino mínimo que confirma identidad y rol — el catálogo es HU-04.

La restricción técnica que manda sobre el diseño: **el servidor no puede leer `localStorage`**. Por eso la protección de rutas es del lado del cliente, con un guard que resuelve la sesión antes de pintar el área privada, y el `middleware` de Next queda descartado para esto.

## Technical Context

**Language/Version**: TypeScript 5 sobre Node 22 (ESM), React 19.3, Next.js 16.4.6 App Router

**Primary Dependencies**: ninguna nueva. `next`, `react`, `react-dom`, `tailwindcss` 4 ya están instalados; el cliente HTTP usa `fetch` nativo y la lectura del rol usa `atob`

**Storage**: `localStorage` del navegador, clave única `prueba-upc.session`

**Testing**: sin runner en `front/` (la spec lo declara fuera de alcance). Verificación manual guiada por `quickstart.md` más el gate estático `npm run lint` + `npx tsc --noEmit` + `npm run build`

**Target Platform**: navegador, Front servido en `http://localhost:3000`

**Project Type**: aplicación web Next.js App Router

**Performance Goals**: acceso con credenciales válidas bajo 2 s en local (SC-006)

**Constraints**: `cacheComponents` y `partialPrefetching` están activos en `next.config.ts`; ninguna página de esta feature se prerenderiza con datos de sesión, porque la sesión no existe en el servidor

**Scale/Scope**: 2 pantallas (`/login`, `/panel`), 3 módulos de librería, 2 componentes de sesión

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Estado | Evidencia |
|---|---|---|
| I. Stack obligatorio e inmutable | PASS | Next.js 16.4 con su `npm` y puerto 3001; no se agregan dependencias |
| II. Contrato explícito, desviación documentada | PASS | El contrato del enunciado (`token` en el cuerpo, secreto enviado por el cliente, token eterno) se desvía a propósito y queda registrado: sin `X-Jwt-Secret` (FR-003), credencial sólo en cabecera (FR-005), vencimiento 8 h heredado de 003. Se replica en `README.md` e `ia/README.md` |
| III. Integridad del catálogo y del UPC | N/A | No se toca persistencia ni la carga |
| IV. Autorización en el servidor | PASS | La interfaz oculta acciones, no autoriza (FR-010): el guard del API sigue siendo la única autoridad |
| V. Trabajo incremental y documentación de IA | PASS | Entrega por unidades de trabajo con commits convencionales; `ia/README.md` registra las decisiones de esta feature |

Sin violaciones: `Complexity Tracking` no aplica.

## Project Structure

### Documentation (this feature)

```text
ia/planes/specs/004-front-session/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── session-storage.md
│   └── api-client.md
└── checklists/
    └── requirements.md
```

### Source Code (repository root)

```text
front/
├── app/
│   ├── layout.tsx                  # existente: fuentes y estilos globales
│   ├── page.tsx                    # redirige a /panel (el guard decide)
│   ├── login/
│   │   └── page.tsx                # pantalla de acceso (client component)
│   └── panel/
│       └── page.tsx                # área privada mínima: identidad y rol
├── components/
│   ├── login-form.tsx              # formulario, validación local y mensajes
│   ├── session-guard.tsx           # resuelve la sesión antes de pintar el área privada
│   └── session-summary.tsx         # identidad, rol y acciones visibles según rol
├── lib/
│   ├── api-client.ts               # login y fetch autenticado con mapeo de errores
│   ├── api-errors.ts               # tipos de error y traducción de respuestas
│   └── session.ts                  # lectura, escritura, borrado y eventos de la sesión
└── .env.example                    # NEXT_PUBLIC_API_URL=http://localhost:3001
```

**Structure Decision**: la sesión es estado del navegador, así que vive en un módulo (`lib/session.ts`) y no en un contexto de React: el `storage` event de otra pestaña tiene que poder disparar el cierre de sesión sin depender del árbol de componentes. El guard es un componente cliente envolvente en lugar de `middleware`, porque `middleware` corre en el servidor y `localStorage` no existe ahí.

## Phase 0: Research

Resultado en `research.md`: R1 a R9, incluyendo la lectura de `localStorage` después de la hidratación, el contrato de la clave, la propagación entre pestañas y el saneamiento del destino posterior al acceso.

## Phase 1: Design

- `data-model.md`: forma del valor guardado, derivación del rol y ciclo de vida de la sesión.
- `contracts/session-storage.md`: clave, forma del valor, garantías.
- `contracts/api-client.md`: funciones, cabeceras, tabla de mapeo de errores.
- `quickstart.md`: 8 escenarios verificables a mano.
