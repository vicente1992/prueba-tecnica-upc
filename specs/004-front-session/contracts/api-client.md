# Contract: cliente del API

## Configuración

| Aspecto | Valor |
|---|---|
| Base | `process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001'` |
| Cabeceras base | `Content-Type: application/json` sólo cuando hay cuerpo |
| Autenticación | `Authorization: Bearer <accessToken>` en toda petición autenticada, cualquier método |
| Cabeceras nunca enviadas | `X-Jwt-Secret` |

## Funciones

### `login(username: string, password: string): Promise<Session>`

`POST {base}/auth/login` con cuerpo `{"username","password"}`. Respuesta esperada `200` con `{"accessToken": string}`. Devuelve la sesión derivada y la persiste. Con `400` propaga los mensajes del DTO; con `401` devuelve `invalid-credentials`; sin red devuelve `offline`.

### `authorizedFetch(path: string, init?: RequestInit): Promise<Response>`

Agrega la cabecera de autorización y delega en `fetch`. Si no hay sesión, no emite la petición y devuelve `unauthorized`. Con respuesta `401` descarta la sesión antes de resolver, para que ningún llamador olvide hacerlo.

## Mapeo de errores

| Situación | Código interno | Mensaje mostrado |
|---|---|---|
| `POST /auth/login` responde `401` | `invalid-credentials` | "Credenciales inválidas." (idéntico para usuario inexistente y contraseña incorrecta) |
| `POST /auth/login` responde `400` | `validation` | los mensajes del DTO, uno por campo |
| Cualquier respuesta `401` con sesión iniciada | `session-expired` | "Tu sesión terminó. Volvé a ingresar." + descarte de la credencial |
| Respuesta `403` | `forbidden` | "No tenés permiso para esta operación." |
| Respuesta `5xx` | `server-error` | "El servidor no pudo completar la operación." |
| `fetch` rechaza | `offline` | "No se pudo conectar con el servidor." (la sesión NO se descarta) |

## Garantías

1. Una sola función arma la cabecera de autorización: no hay peticiones autenticadas construidas a mano.
2. El `401` se maneja en un solo lugar, antes de que el componente vea la respuesta.
3. Todo error que llega a la interfaz es un código de esta tabla; ningún componente interpreta códigos HTTP.
4. `offline` nunca descarta una sesión válida.
