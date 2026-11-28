# Research: Sesión de usuario en el Front

## R1 — `localStorage` no existe en el servidor

**Decisión**: leer la sesión dentro de `useEffect`, nunca durante el render.

**Rationale**: con App Router, el primer render de un client component ocurre también en el servidor por SSR. `window` no está definido ahí, y si se consulta el almacenamiento durante el render el resultado del servidor y el del cliente difieren: React tira un error de hidratación. Leer en `useEffect` garantiza un primer pintado neutro en ambos lados y el estado real una vez montado.

**Consecuencia de diseño**: el guard renderiza `null` mientras no resolvió la sesión. Es un frame, no un parpadeo perceptible, y es preferible a mostrar el área privada y retirarla.

**Alternativas descartadas**: `typeof window !== 'undefined'` en el render (sigue produciendo dos árboles distintos), `dynamic(..., { ssr: false })` (oculta el problema en vez de resolverlo), y renderizar un esqueleto con forma de área privada (deja ver estructura privada a quien no tiene sesión).

## R2 — La protección de rutas es del cliente, no `middleware`

**Decisión**: componente cliente `SessionGuard` que envuelve el área privada.

**Rationale**: `middleware` corre en el servidor de Next y no tiene acceso a `localStorage`. Para usarlo habría que mover la credencial a una cookie, que es exactamente lo que FR-004 prohíbe. El guard del cliente es honesto sobre dónde vive la sesión: si el navegador no la tiene, la página privada no se pinta.

**Riesgo asumido y documentado**: cualquier contenido del área privada que se renderice desde el servidor queda en el HTML aunque el guard no lo muestre. Por eso esta entrega no renderiza datos privados desde el servidor: el área privada sólo muestra lo que la credencial aporta.

**Alternativa descartada**: guardar la credencial en una cookie `httpOnly` y proteger con `middleware`. Es más seguro, pero incumple el requisito explícito del enunciado (token en `localStorage`).

## R3 — Clave y forma del valor guardado

**Decisión**: clave `prueba-upc.session`; valor `{"accessToken":"<jwt>"}` serializado como JSON.

**Rationale**: un objeto con nombre de campo deja lugar a crecer (por ejemplo un `savedAt`) sin migrar el formato, y la clave lleva el prefijo del proyecto para no colisionar con otras aplicaciones servidas desde `localhost`. Guardar sólo la credencial evita duplicar datos que ya están dentro del token: usuario, rol y vencimiento se derivan de él.

**Alternativas descartadas**: guardar dos claves (`token` y `role`) — se desincronizan; guardar el token en crudo — cualquier evolución del formato obliga a adivinar; guardar el rol como dato propio — la fuente de verdad pasaría a ser una copia.

## R4 — Derivar usuario y rol sin dependencias

**Decisión**: decodificar el segmento de carga del JWT con `atob`, corrigiendo base64url a base64.

**Rationale**: el token ya está en el navegador y su contenido es público por definición (firmado, no cifrado). Agregar una librería de JWT para leer un JSON no aporta verificación: la firma la valida el servidor en cada petición, y FR-010 lo declara ayuda visual.

**Consecuencia**: `atob` no acepta `-` ni `_`; hay que mapear a `+` y `/` y rellenar el padding. Si el token no tiene tres segmentos o el JSON no parsea, se trata como sesión inválida y se descarta.

**Alternativa descartada**: `jose` o `jsonwebtoken` en el cliente — peso y superficie de ataque para una lectura que no verifica nada.

## R5 — Propagación del cierre de sesión entre pestañas

**Decisión**: escuchar el evento `storage` del navegador sobre la clave de sesión.

**Rationale**: `storage` se dispara en las demás pestañas del mismo origen cuando cambia el valor, y no en la que hizo el cambio. Eso es justo lo que hace falta: el logout de una pestaña avisa a las otras sin coordinación propia. Un `BroadcastChannel` funcionaría igual pero no cubre el caso de una pestaña que se abre después.

**Alternativa descartada**: polling cada N segundos — latencia arbitraria y trabajo constante para un evento que el navegador ya emite.

## R6 — Cliente HTTP y mapeo de errores

**Decisión**: `lib/api-client.ts` con `login()` y `authorizedFetch()`; la traducción de respuestas vive en `lib/api-errors.ts` como función pura.

**Rationale**: separar la traducción permite razonar sobre cada código sin levantar el navegador, y deja el cliente con una sola responsabilidad (armar la petición). El mapeo: `401` → sesión terminada (descartar credencial y volver al acceso), `403` → permiso insuficiente, otros `4xx` → mensaje del servidor tal cual (los del DTO en el login), error de red → sin conexión, sin descartar la sesión.

**Consecuencia**: `authorizedFetch` centraliza la regla del 401. Ningún componente decide por su cuenta si una sesión venció.

**Alternativa descartada**: `axios` con interceptores — una dependencia más para lo que hace `fetch` con veinte líneas.

## R7 — Dirección del API por variable pública

**Decisión**: `process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'`, con `front/.env.example` documentando la variable.

**Rationale**: FR-016 pide configurabilidad con ese valor por defecto. Next inlinea las variables `NEXT_PUBLIC_*` en el bundle del cliente en tiempo de compilación, así que el valor por defecto tiene que estar en el código, no sólo en el `.env`.

**Alternativa descartada**: derivar la URL del host del navegador — el Front y el API son orígenes distintos y no hay relación que derivar.

## R8 — Destino posterior al acceso

**Decisión**: parámetro `next` validado: debe empezar con `/` y no con `//`.

**Rationale**: sin validación, `?next=https://otro-sitio` convierte el login en un redirector abierto; con `//` el navegador interpreta un host. La comprobación es de dos condiciones y evita la clase entera de fallos.

**Alternativa descartada**: guardar el destino en `sessionStorage` — se pierde al abrir en pestaña nueva y agrega estado que el parámetro ya resuelve.

## R9 — Acciones de escritura antes de HU-04

**Decisión**: el área privada muestra la sección de acciones sólo a `admin` y sus controles quedan deshabilitados con una nota de que el catálogo llega en HU-04.

**Rationale**: FR-011 se puede verificar (el `manager` no ve la sección) sin inventar operaciones que el API todavía no expone. FR-012 (mensaje de permiso insuficiente) se implementa en el mapeo de errores y se verifica cuando HU-04 aporte las rutas de escritura; hasta entonces no hay endpoint con el que provocar un 403 real.

**Alternativa descartada**: agregar un endpoint de escritura al API sólo para probar el Front — mete alcance de otra historia dentro de esta entrega.
