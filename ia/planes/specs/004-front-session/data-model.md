# Data Model: Sesión de usuario en el Front

Esta feature no persiste nada en el servidor: el único almacenamiento es el `localStorage` del navegador. El modelo describe esa forma y el ciclo de vida del estado en memoria.

## Valor persistido

| Aspecto | Definición |
|---|---|
| Clave | `prueba-upc.session` |
| Forma | `{"accessToken": "<jwt>"}` serializado como JSON |
| Escritura | Sólo en el login exitoso y en la recuperación de una sesión existente |
| Borrado | Logout, rechazo `401` del servidor y token ilegible |
| Autoridad | El servidor: el contenido del token no autoriza nada por sí solo |

## Sesión derivada (en memoria)

| Campo | Origen | Tipo | Notas |
|---|---|---|---|
| `accessToken` | valor persistido | `string` | Se envía tal cual en `Authorization: Bearer` |
| `username` | claim `username` del token | `string` | Sólo para mostrar |
| `role` | claim `role` del token | `'admin' \| 'manager'` | Decide qué acciones se ofrecen, no qué se permite |
| `expiresAt` | claim `exp` del token | `Date` | Permite avisar antes de que el servidor rechace |

Un token sin los tres segmentos, con JSON ilegible o sin los claims `username`, `role` y `exp` se considera **sesión inválida**: se descarta el valor persistido y se vuelve al acceso.

## Estado de la interfaz

| Estado | Cuándo | Qué se ve |
|---|---|---|
| `resolviendo` | primer render, antes de leer el almacenamiento | nada (el guard no pinta) |
| `anonimo` | no hay credencial guardada o se descartó | pantalla de acceso |
| `autenticado` | hay sesión derivada válida | área privada con identidad y rol |
| `enviando` | login en curso | formulario bloqueado |
| `error` | credenciales inválidas, permiso insuficiente o sin conexión | mensaje junto al formulario o en el área privada |

## Ciclo de vida

```text
          login 200                     logout / 401 / token ilegible
anonimo ───────────────► autenticado ───────────────────────────────► anonimo
   ▲                          │
   │        recarga           │
   └──────────────────────────┘   (el guard relee el almacenamiento)
```

Invariantes:

- **I1**: sólo existe un valor bajo la clave de sesión; nunca dos tokens en paralelo.
- **I2**: si el servidor responde `401`, la credencial se descarta antes de mostrar el mensaje; no queda un token muerto en el almacenamiento.
- **I3**: el cierre de sesión en una pestaña elimina el valor, y el evento `storage` lleva a las demás al estado `anonimo`.
- **I4**: el rol mostrado proviene siempre del token vigente, nunca de un valor guardado aparte.
- **I5**: ningún dato de la sesión se escribe en la URL, en cookies ni en variables de entorno.
