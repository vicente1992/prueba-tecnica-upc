# Contract: almacenamiento de la sesión

## Clave

```text
prueba-upc.session
```

Única, estable y con prefijo del proyecto. Ningún otro valor del Front se guarda en `localStorage`.

## Forma del valor

```json
{ "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." }
```

Serializado como JSON. Un valor que no parsea, que no trae `accessToken` como texto o cuyo token no tiene tres segmentos se trata como ausente y se borra.

## Operaciones

| Operación | Efecto | Dispara `storage` en otras pestañas |
|---|---|---|
| `saveSession(accessToken)` | escribe el valor | sí |
| `readSession()` | devuelve la sesión derivada o `null`; si el token es ilegible, borra el valor y devuelve `null` | no |
| `clearSession()` | elimina la clave | sí |
| `onSessionChange(cb)` | suscribe a los cambios de la clave y a un evento propio para la misma pestaña | — |

## Garantías

1. La credencial **nunca** se escribe en cookies, en la URL ni en variables de entorno.
2. La credencial **nunca** se duplica: no viaja en el cuerpo de ninguna petición.
3. `readSession()` es la única puerta de lectura; ningún componente toca `localStorage` directamente.
4. Un token vencido sigue siendo una sesión derivada válida: el vencimiento lo decide el servidor y el Front sólo lo usa para avisar.
5. El cierre de sesión es idempotente: llamarlo sin sesión no falla ni deja residuos.

## Qué NO garantiza

- Confidencialidad frente a scripts del mismo origen. Un XSS puede leer la credencial; es el riesgo aceptado del contrato del enunciado y está registrado en `README.md` e `ia/README.md`.
- Verificación de la firma. El Front decodifica el token para leer el rol, no para validarlo.
- Protección de datos del servidor. El HTML del área privada no debe contener información privada, porque el guard corre en el cliente.
