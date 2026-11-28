# Contrato: API de autenticación

**Feature**: `003-user-auth` | **Base**: `http://localhost:3001`

## POST /auth/login

Inicio de sesión con usuario y contraseña en el cuerpo JSON.

**Desviación deliberada**: el enunciado lo define como `GET /auth/login?username=&password=`. Una contraseña en la URL queda en el historial del navegador, en los logs del servidor y en cualquier proxy intermedio. Se usa `POST` con cuerpo y el `GET` no existe: responde 404. Queda registrado en `README.md` e `ia/README.md`.

### Request

```http
POST /auth/login
Content-Type: application/json

{ "username": "admin@prueba.local", "password": "Admin123!" }
```

| Campo | Obligatorio | Regla |
|---|---|---|
| `username` | sí | Se compara contra `users.username`; vacío o ausente es credencial inválida |
| `password` | sí | Se compara con bcrypt contra el hash almacenado; vacío o ausente es credencial inválida |

Un cuerpo inválido —JSON ilegible, campo faltante, tipo incorrecto o contraseña de sólo espacios— responde `400` con el detalle de cada campo (`LoginDto`, `ValidationPipe` global). El `401` genérico queda reservado para credenciales incorrectas: es donde distinguir usuario de contraseña sería un oráculo.

### 200 OK

```json
{ "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." }
```

- JWT firmado `HS256` con el `JWT_SECRET` del servidor.
- Claims: `sub`, `username`, `role`, `iat`, `exp`.
- `exp` = emisión + `JWT_EXPIRES_IN` (8 h por defecto).
- Código 200 y no 201: el login no crea nada.

### 401 Unauthorized

Para **todos** los casos de falla, con el mismo cuerpo:

```json
{
  "statusCode": 401,
  "message": "Credenciales inválidas",
  "errorCode": "INVALID_CREDENTIALS"
}
```

| Caso | ¿Mismo cuerpo? |
|---|---|
| Usuario inexistente | sí |
| Contraseña incorrecta | sí |
| `username` o `password` vacíos o ausentes | sí |
| Cuerpo mal formado | sí |
| Usuario sin rol válido | sí |

No hay diferencia de mensaje ni de tiempo perceptible entre usuario inexistente y contraseña incorrecta: ambos comparan contra un hash antes de decidir.

### Notas de contrato

- El cliente **no envía** `X-Jwt-Secret`: el secreto de firma vive sólo en la API. Si una herramienta externa la manda, la API la ignora y la respuesta no cambia.
- CORS: sólo los orígenes de `CORS_ORIGINS` (por defecto `http://localhost:3000`), con `Authorization` y `Content-Type` permitidos y `credentials: false`. La cabecera `X-Jwt-Secret` no se anuncia: el Front no la envía. Un origen fuera de la lista no recibe los encabezados de CORS.
- El servidor no registra el cuerpo del login en ningún log.

## GET /auth/login

**No existe.** Responde 404. Ver la desviación al inicio de este documento.

## GET /auth/logout

**No existe.** El cierre de sesión es del cliente: descarta la credencial del almacenamiento local. Un endpoint que no invalida nada en el servidor daría una falsa sensación de revocación.

## Errores de autenticación en el resto de la API

Cualquier ruta protegida responde lo mismo cuando falta la credencial, está manipulada o venció:

```http
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Bearer
```

```json
{
  "statusCode": 401,
  "message": "Credenciales inválidas",
  "errorCode": "INVALID_CREDENTIALS"
}
```

El detalle de qué rutas quedan protegidas y con qué rol por método está en [authorization.md](./authorization.md).
