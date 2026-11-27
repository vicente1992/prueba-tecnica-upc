# Data Model: Autenticación y permisos por rol

**Feature**: `003-user-auth` | **Date**: 2026-11-27

Esta feature **no agrega tablas ni columnas**. Reutiliza la tabla `users` creada por `001-database-setup` y sembrada por `002-catalog-initial-load`. Lo que define son las formas de la credencial y de la sesión del cliente, y las reglas que las gobiernan.

## Usuario (tabla `users`, existente)

| Columna | Tipo | Rol en esta feature |
|---|---|---|
| `id` | `serial` PK | Identifica al usuario en el claim y en el registro de autorización |
| `username` | `varchar(120)` UNIQUE NOT NULL | Identificador de acceso que llega en el cuerpo del login |
| `password_hash` | `varchar(100)` NOT NULL | Hash bcrypt con el que se compara la contraseña; nunca sale de la API |
| `role` | enum `admin` \| `manager` NOT NULL | Único origen de verdad para autorizar |
| `created_at` | `timestamptz(0)` | Informativo; no participa de la autenticación |

Cuentas existentes: `admin@prueba.local` (rol `admin`) y `manager@prueba.local` (rol `manager`).

### Reglas

1. `username` es único y se compara tal cual llega, sin normalizar mayúsculas: los identificadores son correos ya escritos en minúsculas.
2. La contraseña se compara con `bcrypt.compare` contra `password_hash`; el texto plano no se almacena, no se registra y no se devuelve.
3. Si el usuario no existe, se compara igual contra un hash señuelo antes de rechazar, para que el tiempo de respuesta no distinga los dos casos.
4. El `role` se lee de esta fila en cada petición autenticada; un valor dentro de la credencial nunca decide.

## Credencial (JWT, no persistida)

| Claim | Contenido | Uso |
|---|---|---|
| `sub` | `users.id` | Localizar al usuario en cada petición |
| `username` | `users.username` | Trazabilidad y lectura humana del token |
| `role` | `admin` \| `manager` | Informativo: la autorización usa el rol de la base |
| `iat`, `exp` | Emisión y vencimiento | `exp` = `iat` + `JWT_EXPIRES_IN` (8 h por defecto) |

### Reglas

1. Firma `HMAC-SHA256` con el `JWT_SECRET` de la configuración de la API. Ningún secreto viaja desde el cliente.
2. Una credencial con firma inválida, formato inválido, `exp` vencido o `role` desconocido se trata como ausente: 401 y ningún dato del catálogo.
3. No se persiste en ningún lado: no hay tabla de sesiones ni de tokens.
4. Se emite una sola vez por login exitoso; no hay renovación.

## Sesión (cliente)

| Elemento | Dónde vive | Regla |
|---|---|---|
| Credencial | Almacenamiento local del navegador | Se envía en cada petición; se descarta al cerrar sesión |
| Secreto de firma | Solo en la API | El cliente no lo tiene, no lo guarda y no lo envía |
| Rol efectivo | Base de datos | La interfaz puede ocultar acciones, pero la decisión es del servidor |

### Transiciones

```text
sin sesión ──login correcto──▶ sesión activa ──recarga──▶ sesión activa
     ▲                              │
     │                              ├──credencial vencida (8 h)──▶ 401 ──▶ sin sesión
     └────────cierre de sesión──────┘
```

## Permisos

| Permiso | `admin` | `manager` | Rutas que lo declaran |
|---|---|---|---|
| Métodos `GET`, `HEAD`, `OPTIONS` | sí | sí | Consultas de productos y categorías |
| Métodos `POST`, `PUT`, `PATCH`, `DELETE` | sí | no | Crear, editar y eliminar productos |

Un rol desconocido no recibe ningún permiso y se rechaza en la autenticación (401), no en la autorización.

## Volumen esperado

Sin cambios respecto de la feature 002: **2 usuarios**, 0 credenciales persistidas, 0 sesiones persistidas.

## Invariantes

| # | Invariante | Dónde se garantiza |
|---|---|---|
| I1 | Ninguna ruta del catálogo responde sin credencial válida | Guard global de `@nestjs/authentication` |
| I2 | Ninguna petición con método distinto de `GET` se autoriza con el rol `manager` | Guard global de escritura |
| I3 | El rol que decide es el de la base, no el del token | Lectura del usuario por petición |
| I4 | Toda falla de autenticación produce el mismo 401 genérico | Servicio de login y provider de autenticación |
| I5 | La contraseña en texto plano no se almacena, no se registra y no se devuelve | `bcryptjs` y el contrato de respuesta |
| I6 | La credencial no se persiste en el servidor | Diseño sin estado |
| I7 | El secreto de firma no sale de la API | Configuración del servidor |
