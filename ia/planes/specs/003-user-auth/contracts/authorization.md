# Contrato: autorización de rutas

**Feature**: `003-user-auth` | **Base**: `http://localhost:3001`

## Matriz de permisos

| Ruta (cuando exista) | Método | `admin` | `manager` | Sin sesión |
|---|---|---|---|---|
| `GET /products` | GET | permitido | permitido | 401 |
| `GET /products/:id` | GET | permitido | permitido | 401 |
| `GET /categories` | GET | permitido | permitido | 401 |
| `GET /categories/:code/subcategories` | GET | permitido | permitido | 401 |
| `POST /products` | POST | permitido | **403** | 401 |
| `PUT /products/:id` | PUT | permitido | **403** | 401 |
| `PATCH /products/:id` | PATCH | permitido | **403** | 401 |
| `DELETE /products/:id` | DELETE | permitido | **403** | 401 |

La regla es el método: `GET` para cualquier sesión válida, cualquier otro método sólo para `admin`. La ruta `GET /products/:id/delete` del contrato **no existe** (responde 404): un borrado por enlace se dispara con sólo abrir una URL.

En esta feature sólo existen `POST /auth/login` (público) y las rutas protegidas que agreguen HU-02 y HU-04. La matriz fija el criterio que esas rutas deben declarar.

## Ubicación de la credencial

| Operación | Cómo viaja |
|---|---|
| Consultas (`GET`) | `Authorization: Bearer <accessToken>` |
| Creaciones, ediciones y borrados | Cabecera `Authorization: Bearer`, igual que en las consultas. El campo `token` del cuerpo que pide el enunciado se ignora |

Si una petición trae credencial en los dos lugares y no coinciden, se rechaza con 401.

## Códigos

### 401 — no hay credencial utilizable

```json
{ "statusCode": 401, "message": "Credenciales inválidas", "errorCode": "INVALID_CREDENTIALS" }
```

Aplica a: sin cabecera ni campo, formato inválido, firma inválida, credencial vencida, usuario eliminado, rol desconocido. La cabecera `WWW-Authenticate: Bearer` acompaña la respuesta.

### 403 — hay credencial, falta el permiso

```json
{ "statusCode": 403, "message": "No autorizado para esta operación", "errorCode": "FORBIDDEN" }
```

Aplica a: `manager` ejecutando cualquier escritura. El catálogo no cambia.

## Reglas de implementación

1. El control de escritura es un guard global por método, no una declaración por ruta: una ruta nueva de escritura queda protegida sin que nadie tenga que acordarse de anotarla.
2. El rol se lee de la tabla `users` en cada petición; el claim del token no autoriza por sí solo.
3. `AuthenticationModule` se importa antes de `AuthorizationModule`; al revés, la aplicación no arranca.
4. La lista de métodos de escritura se exporta desde `authorization/write-methods.ts`; ningún controlador ni guard la repite a mano.
5. Una ruta pública es una decisión explícita y se relee en cada revisión: hoy sólo `POST /auth/login`.
