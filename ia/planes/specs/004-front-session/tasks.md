---

description: "Task list for feature 004-front-session"
---

# Tasks: Sesión de usuario en el Front

**Input**: Design documents from `/ia/planes/specs/004-front-session/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: la especificación no pide pruebas automatizadas y `front/` no tiene runner (plan.md, Technical Context). La verificación es el gate estático (`npm run lint`, `npx tsc --noEmit`, `npm run build`) más los escenarios manuales de `quickstart.md`. No se agrega un runner en esta entrega.

**Organization**: tareas agrupadas por historia de usuario para que cada una se pueda implementar y verificar sola.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: puede correr en paralelo (archivos distintos, sin dependencias)
- **[Story]**: historia a la que pertenece (US1, US2, US3, US4)
- Rutas exactas en cada descripción; todas relativas a `front/`

## Path Conventions

Aplicación web con dos mitades ya separadas: la API vive en `api/`, el Front en `front/`. Estas tareas tocan sólo `front/`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: configuración mínima que ninguna historia puede asumir por su cuenta

- [X] T001 [P] Crear `front/.env.example` con `NEXT_PUBLIC_API_URL=http://localhost:3001` y una línea que explique que es la única configuración del Front, referenciando `research.md` R7
- [X] T002 [P] Ajustar `front/app/layout.tsx`: `lang="es"`, metadatos propios del catálogo (título y descripción) y conservación de las fuentes Geist y de `LayoutProps<"/">`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: los dos módulos puros que ambas historias P1 comparten. Sin ellos ninguna historia se puede implementar.

**⚠️ CRITICAL**: ninguna historia empieza antes de cerrar esta fase.

- [X] T003 Implementar `front/lib/session.ts` según `contracts/session-storage.md`: clave `prueba-upc.session`, `saveSession`, `readSession`, `clearSession`, `onSessionChange`, y la decodificación de la credencial con `atob` corrigiendo base64url (`research.md` R4). Citar `data-model.md` → `ValorPersistido.clave`, `ValorPersistido.valor`, `Sesion.accessToken`, `Sesion.username`, `Sesion.role`, `Sesion.expiresAt`; un valor ilegible o sin las tres reclamaciones es sesión inválida y se descarta
- [X] T004 Implementar `front/lib/api-errors.ts` como función pura que traduce el resultado de una petición a uno de los seis casos de `contracts/api-client.md` (`invalid-credentials`, `validation`, `session-expired`, `forbidden`, `server-error`, `offline`) con su mensaje en español

**Checkpoint**: existen el almacenamiento y el vocabulario de errores; las historias pueden empezar.

---

## Phase 3: User Story 1 - Iniciar sesión desde la interfaz (Priority: P1) 🎯 MVP

**Goal**: el usuario entra con cualquiera de las dos cuentas y ve en pantalla quién es y con qué rol.

**Independent Test**: con el API en 3000, abrir `http://localhost:3000/login`, entrar con `admin@prueba.local` / `Admin123!` y comprobar que se llega al panel con el usuario y el rol `admin`; repetir con la cuenta `manager`.

- [X] T005 [US1] Implementar `login(credentials)` en `front/lib/api-client.ts` según `contracts/api-client.md`: `POST ${NEXT_PUBLIC_API_URL}/auth/login` con `Content-Type: application/json`, nunca `X-Jwt-Secret`, y mapeo del resultado con `api-errors.ts` (`research.md` R6, R7)
- [X] T006 [P] [US1] Crear `front/components/login-form.tsx` como componente cliente: campos usuario y contraseña, validación local de requeridos y de contraseña compuesta sólo por espacios con el envío bloqueado, botón deshabilitado mientras envía, y región de error con `aria-live`
- [X] T007 [US1] Crear `front/app/login/page.tsx`: renderiza `LoginForm` y, si ya hay sesión guardada, redirige al panel sin mostrar el formulario (`data-model.md` → estado `autenticado`)
- [X] T008 [US1] Reemplazar el contenido de `front/app/page.tsx` por la pantalla de entrada: sin sesión redirige a `/login`, con sesión redirige al panel (`data-model.md` → estados `anonimo` y `autenticado`)
- [X] T009 [US1] Crear `front/app/panel/page.tsx` y `front/components/session-summary.tsx` mostrando usuario y rol leídos de la credencial, con la salvedad visible de que el servidor decide los permisos (`spec.md` FR-010, FR-018)

**Checkpoint**: el MVP está en pie: se entra, se ve la identidad y se recarga sin perderla.

---

## Phase 4: User Story 2 - Mantener la sesión y autenticar cada petición (Priority: P1)

**Goal**: la sesión sobrevive a la recarga, las peticiones llevan la credencial y un 401 devuelve al acceso.

**Independent Test**: ya autenticado, recargar el panel y comprobar que no se pide login otra vez; ejecutar la petición autenticada de prueba y ver que responde 200 con la credencial y 401 sin ella; borrar el valor del almacenamiento y recargar para ver la redirección al acceso.

- [X] T010 [US2] Implementar `authorizedFetch(path, init)` en `front/lib/api-client.ts`: agrega `Authorization: Bearer`, y ante un 401 descarta la sesión antes de rechazar con `session-expired` (`contracts/api-client.md`, `spec.md` FR-005, FR-007)
- [X] T011 [US2] Crear `front/components/session-guard.tsx`: resuelve la sesión en `useEffect` (`research.md` R1), expone los estados `resolviendo`, `anonimo` y `autenticado`, y redirige a `/login?next=<ruta>` cuando no hay credencial (`data-model.md` → estados de interfaz)
- [X] T012 [US2] Envolver `front/app/panel/page.tsx` con `SessionGuard` y agregar una petición autenticada de comprobación al API usando `authorizedFetch`, mostrando su resultado (`spec.md` SC-002)
- [X] T013 [US2] Validar el parámetro `next` en `front/app/login/page.tsx`: aceptar sólo rutas que empiecen con `/` y no con `//`, y caer al panel en cualquier otro caso (`research.md` R8)

**Checkpoint**: recargar no molesta y toda petición del Front lleva credencial.

---

## Phase 5: User Story 3 - Cerrar sesión (Priority: P2)

**Goal**: salir deja el área privada inalcanzable, también con el botón de retroceso y desde otra pestaña.

**Independent Test**: autenticado, pulsar cerrar sesión y comprobar que se vuelve al acceso, que el botón de retroceso no devuelve al panel y que una segunda pestaña abierta en el panel también sale.

- [X] T014 [US3] Agregar la acción de cerrar sesión en `front/components/session-summary.tsx`: `clearSession()` y vuelta al acceso con `router.replace` para no dejar la ruta en el historial (`spec.md` FR-008)
- [X] T015 [US3] Suscribir `front/components/session-guard.tsx` a `onSessionChange` para que el cierre desde otra pestaña se refleje sin recargar (`research.md` R5, `contracts/session-storage.md`)

**Checkpoint**: el logout funciona en una pestaña y se propaga.

---

## Phase 6: User Story 4 - Ver la interfaz según el rol (Priority: P2)

**Goal**: `admin` ve las acciones de escritura disponibles y `manager` las ve deshabilitadas con su explicación.

**Independent Test**: entrar con cada cuenta y comparar la sección de acciones: `admin` con controles activos, `manager` con controles deshabilitados y la nota de que el servidor respondería 403.

- [X] T016 [US4] Agregar en `front/components/session-summary.tsx` la sección de acciones según `Sesion.role` (`data-model.md`): controles activos para `admin`, deshabilitados con explicación para `manager`, y nota de que las rutas reales llegan con HU-04 (`research.md` R9)
- [X] T017 [US4] Mostrar en `front/components/session-summary.tsx` el mensaje de permiso insuficiente del caso `forbidden` cuando una petición devuelva 403, sin deshabilitar la navegación (`spec.md` FR-012)

**Checkpoint**: las cuatro historias funcionan por separado.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: accesibilidad, documentación y gate final

- [X] T018 [P] Revisar accesibilidad en `front/components/login-form.tsx`, `front/components/session-guard.tsx` y `front/components/session-summary.tsx`: etiquetas asociadas a cada campo, orden de tabulación lógico, foco al primer campo con error y anuncio del error por lector de pantalla (`spec.md` FR-017)
- [X] T019 [P] Actualizar `README.md`: sección del Front con la variable `NEXT_PUBLIC_API_URL`, cómo entrar, qué hace el logout y dónde se ven los permisos por rol
- [X] T020 [P] Registrar en `ia/README.md` las decisiones de esta feature: guard en cliente porque el servidor no lee `localStorage`, un único módulo toca el almacenamiento, el 401 se maneja en el cliente HTTP, `?next=` validado y rol como ayuda visual
- [X] T021 Ejecutar el gate estático en `front/`: `npm run lint`, `npx tsc --noEmit` y `npm run build`
- [X] T022 Validar los 8 escenarios de `quickstart.md` con el API levantado y las dos cuentas — verificado a nivel HTTP: `/`, `/login` y `/panel` responden 200, el formulario renderiza y el preflight desde `http://localhost:3000` habilita `Content-Type` y `Authorization` sin anunciar `X-Jwt-Secret`; los flujos que dependen de `localStorage` (login, recarga, logout, propagación entre pestañas) requieren navegador y quedan como verificación manual.
- [X] T023 Marcar las tareas de `ia/planes/specs/004-front-session/tasks.md` y proponer los mensajes de commit por unidad de trabajo, sin ejecutarlos

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sin dependencias
- **Foundational (Phase 2)**: depende de Setup; bloquea todas las historias
- **US1 (Phase 3)**: depende de Foundational; no depende de otras historias
- **US2 (Phase 4)**: depende de Foundational y de `login()` de US1 para tener una sesión con la que probar
- **US3 (Phase 5)**: depende de US2 (el panel ya está protegido)
- **US4 (Phase 6)**: depende de US1 (la credencial ya aporta el rol)
- **Polish (Phase 7)**: depende de las historias que se quieran entregar

### Within Each User Story

- Primero los módulos puros (`lib/`), después los componentes, después las páginas
- El componente de formulario antes de la página que lo monta
- La historia termina cuando su prueba independiente pasa

### Parallel Opportunities

- T001 y T002 son independientes entre sí
- T003 y T004 son independientes entre sí
- T006 es independiente de T005 (componente contra módulo)
- T018, T019 y T020 son independientes entre sí

---

## Parallel Example: User Story 1

```bash
# El módulo de acceso y el formulario no comparten archivo:
Task: "Implementar login() en front/lib/api-client.ts"
Task: "Crear front/components/login-form.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Setup (T001-T002) y Foundational (T003-T004)
2. US1 completa (T005-T009)
3. **PARAR Y VALIDAR**: entrar con las dos cuentas y ver identidad y rol
4. Ese es el MVP demostrable de esta feature

### Incremental Delivery

1. US1 → entrar y ver quién soy
2. US2 → la sesión sobrevive y las peticiones se autentican
3. US3 → salir deja el área cerrada, incluso desde otra pestaña
4. US4 → la interfaz distingue roles
5. Polish → accesibilidad, documentación y gate

---

## Notes

- [P] = archivos distintos, sin dependencia pendiente
- La credencial nunca se guarda en variables de entorno ni viaja en el cuerpo: sólo `Authorization: Bearer` (`spec.md` FR-005, `README.md` desviación 15)
- `X-Jwt-Secret` no se envía ni se anuncia en CORS: un preflight que la pida falla, y eso es intencional
- Ningún componente fuera de `lib/session.ts` toca `localStorage`
- El HTML del panel no debe contener datos privados: la sesión se resuelve en el cliente (`research.md` R2)
