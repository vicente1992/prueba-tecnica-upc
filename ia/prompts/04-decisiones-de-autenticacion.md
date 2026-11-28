# Prompt 04 — Decisiones de autenticación tomadas por el desarrollador

**Herramienta:** OpenCode (DeepSeek V4.1 Flash)
**Fecha:** 2026-11-27
**Archivos modificados:** `ia/planes/specs/003-user-auth/`, `README.md`, `ia/README.md`, este documento

## Prompt

> esto no se debe enviar X-Jwt-Secret: cualquier-valor (opcional, ignorado) en el endpint de login Documentar la la carpeta de ia estas decisiones tomadas por mi como desarrollador

## Contexto

La IA propuso distintas posturas para la autenticación de HU-03, algunas alineadas con el enunciado y otras corrigiéndolo. El autor del proyecto eligió una por una. Este documento registra **qué decidió el desarrollador**, qué se aceptó de la propuesta de la IA y qué se descartó, para que el criterio sea defendible en la revisión en vivo.

## Decisiones del desarrollador

| # | Decisión | Alternativa descartada | Por qué |
|---|---|---|---|
| 1 | El secreto de firma vive **sólo en la API**. El cliente no lo tiene y no lo envía. | Implementar literalmente el `X-Jwt-Secret` del enunciado: el Front manda el secreto en cada request. | Si el secreto viaja desde el Front, cualquiera que lea el repositorio puede firmar una credencial con rol `admin`; el valor ya está versionado en `api/.env`, así que exigirlo no protege nada. Además así lo documenta el `README.md` desde el principio. |
| 2 | La cabecera `X-Jwt-Secret` **no forma parte del login**: ni se pide, ni se documenta, ni se espera. | Dejarla como "opcional, ignorada" en el contrato. | Documentar una cabecera que no se usa invita a enviarla y a creer que participa de la autenticación. El contrato dice lo que el cliente debe mandar: usuario y contraseña, nada más. |
| 3 | La credencial **expira a las 8 horas**. | Token sin expiración, como pide el enunciado. | Una credencial eterna sobrevive a cualquier filtración. La vigencia se configura con `JWT_EXPIRES_IN` y una credencial vencida responde 401 igual que una inválida. |
| 4 | Toda falla de login devuelve **el mismo 401 genérico**. | El mensaje del enunciado, que distingue usuario inexistente de contraseña incorrecta. | Un mensaje distinto convierte el login en un oráculo que revela qué cuentas existen. La comparación contra un hash señuelo hace que también el tiempo de respuesta sea indistinguible. |
| 5 | El login es **`POST /auth/login`** con cuerpo JSON. El `GET` responde 405. | `GET` con usuario y contraseña en la query string, como fija el enunciado. | Una contraseña en la URL queda en el historial del navegador, en los logs del servidor y en cualquier proxy intermedio. Es el mismo criterio de la decisión 2: la credencial no viaja en la URL. |
| 6 | **CORS con lista blanca** (`CORS_ORIGINS`, por defecto `http://localhost:3001`). | CORS abierto a cualquier origen, como pide el enunciado. | Con CORS abierto, cualquier página que el usuario visite puede leer respuestas autenticadas desde su navegador. La lista se amplía por configuración, sin tocar código. |
| 7 | La autorización se decide por **método HTTP**: `GET` para ambos roles, cualquier otro método sólo para `admin`. | Permisos por acción (`products:read`/`products:write`) y mantener `GET /products/:id/delete`. | Un `GET` que borra es un enlace que cualquier página puede disparar contra un usuario autenticado. Sin esa ruta, el método es criterio suficiente y no hay declaración por ruta que se pueda olvidar. El borrado queda en `DELETE /products/:id`. |
| 8 | El **rol se relee de la base** en cada petición. | Confiar en el `role` que trae la credencial. | Un cambio de rol o una cuenta borrada tienen efecto inmediato, sin esperar a que la credencial venza. |

**Actualización (2026-11-27).** La decisión 7 sigue siendo la regla por defecto y sobre ella se agregó `@Roles(Role.admin)` en las cuatro rutas de escritura de productos, a pedido del autor. El guard lee primero los roles declarados y, si no hay, aplica la regla del método, así que una ruta de escritura nueva sigue protegida sin anotarla. Ver `09-decorador-de-roles.md`.

## Qué aceptó el desarrollador de la propuesta de la IA

- Usar los paquetes de primera parte de NestJS 12 (`@nestjs/authentication` y `@nestjs/authorization`) en lugar de armar Passport a mano.
- Firmar con `@nestjs/jwt` y verificar con un `AuthenticationProvider` propio, porque el `JWT_SECRET` versionado tiene 19 bytes y el paquete exige 32 para firmar por su cuenta.
- Comparar la contraseña con un hash señuelo cuando el usuario no existe.
- Migrar las pruebas de `api/` a Vitest, porque Jest 30 no carga los paquetes ESM de NestJS en Node 22.
- Documentar cada desviación en `README.md` e `ia/README.md`, como exige el principio II de la constitución.

## Qué descartó

- Enviar el secreto desde el Front y firmar con el valor recibido.
- El mensaje de error que distingue usuario inexistente de contraseña incorrecta.
- El token sin expiración.
- El `GET` para el login y, con él, cualquier credencial en la query string.
- El CORS abierto a cualquier origen.

## Consecuencia sobre el enunciado

Los criterios de HU-03 que se cumplen tal cual: el login existe en `/auth/login`, devuelve `{accessToken}`, la credencial es un JWT HS256 que incluye el rol, el catálogo exige credencial, `manager` no escribe y el cierre de sesión descarta la credencial.

Los criterios que se cumplen con desviación documentada: el método del login (`POST` en lugar de `GET`), la expiración de la credencial (8 h en lugar de eterna), el mensaje de error (genérico en lugar de distinguir el dato que falló), el origen de las peticiones (lista blanca en lugar de cualquiera) y el aporte del secreto (vive en la API en lugar de venir del Front).

Cada uno de esos puntos tiene su fila correspondiente en la sección "Supuestos y decisiones" de `README.md`, para que la defensa no dependa de recordar esta conversación.
