# Quickstart: verificación de la sesión en el Front

Requiere la base y el API levantados (`docker compose up -d`, `pnpm start:dev` en `api/`) y el Front en `http://localhost:3000` (`npm run dev -- -p 3001`).

## 1. Acceso con `admin`

Abrir `http://localhost:3000/`, que redirige a `/login`. Ingresar `admin@prueba.local` / `Admin123!`.

**Esperado**: se llega a `/panel`, se muestra el usuario, el rol `admin` y la sección de acciones. En DevTools → Application → Local Storage aparece `prueba-upc.session` con un `accessToken`.

## 2. Acceso con `manager`

Cerrar sesión, ingresar `manager@prueba.local` / `Manager123!`.

**Esperado**: se llega a `/panel` con rol `manager` y **sin** sección de acciones de escritura.

## 3. Credenciales incorrectas

Desde `/login`, ingresar `admin@prueba.local` / `otra-clave`, y después `noexiste@prueba.local` / `Admin123!`.

**Esperado**: el mismo mensaje en los dos casos ("Credenciales inválidas."), sin indicar cuál de los dos datos falló, y el formulario vuelve a estar habilitado.

## 4. Validación local

Enviar el formulario con usuario vacío; después con contraseña `"   "` (sólo espacios).

**Esperado**: no sale ninguna petición (DevTools → Network sin entradas nuevas) y el campo involucrado queda marcado con su mensaje; el foco se posiciona en el primero con error.

## 5. Persistencia de la sesión

Con sesión iniciada, recargar con F5 en `/panel`.

**Esperado**: se sigue en `/panel` sin volver a escribir credenciales.

## 6. Petición autenticada

En `/panel`, con la pestaña Network abierta, provocar la consulta de identidad (o la acción disponible para `admin`).

**Esperado**: la petición lleva `Authorization: Bearer <token>` y **no** lleva `X-Jwt-Secret` ni un campo `token` en el cuerpo.

## 7. Cierre de sesión

Elegir "Cerrar sesión".

**Esperado**: se vuelve a `/login`, la clave `prueba-upc.session` desaparece, y el botón de retroceso no devuelve al área privada.

## 8. Cierre propagado y sesión vencida

**8a**: abrir dos pestañas en `/panel`; cerrar sesión en una. Al interactuar en la otra, debe quedar fuera.

**8b**: con sesión iniciada, cambiar el valor de `prueba-upc.session` por basura en DevTools y recargar. El Front debe descartarla y volver a `/login`.

**8c**: para simular vencimiento sin esperar 8 horas, reemplazar el valor por un token firmado con otro secreto y recargar; el servidor responde `401`, el Front descarta la sesión y muestra "Tu sesión terminó".

## Gate estático

```bash
cd front
npm run lint
npx tsc --noEmit
npm run build
```
