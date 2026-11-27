# Quickstart: autenticación y permisos por rol

**Feature**: `003-user-auth`

Guía de validación ejecutable. Los detalles de cada respuesta están en [contracts/auth-api.md](./contracts/auth-api.md) y [contracts/authorization.md](./contracts/authorization.md); el porqué de las decisiones, en [research.md](./research.md).

## Prerrequisitos

```bash
# desde la raíz del repositorio
cp .env.example .env
docker compose up -d
docker compose ps            # prueba-upc-db debe estar (healthy)

cd api
pnpm install
pnpm db:setup                # migraciones + cuentas
pnpm run load                # catálogo + cuentas idempotentes
pnpm start:dev               # API en http://localhost:3000
```

Cuentas: `admin@prueba.local` / `Admin123!` y `manager@prueba.local` / `Manager123!`.

## Escenario 1 — el login devuelve una credencial utilizable

```bash
curl -s -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d '{"username":"admin@prueba.local","password":"Admin123!"}'
```

**Esperado**: 200 con `{"accessToken":"..."}`. El token decodificado trae `sub`, `username`, `role: "admin"`, `iat` y `exp`, con `exp - iat` = 8 horas.

## Escenario 2 — toda falla de autenticación es indistinguible

```bash
# usuario inexistente
curl -s -o /tmp/a.json -w "%{http_code}\n" -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d '{"username":"nadie@prueba.local","password":"Admin123!"}'
# contraseña incorrecta
curl -s -o /tmp/b.json -w "%{http_code}\n" -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d '{"username":"admin@prueba.local","password":"otra"}'
diff /tmp/a.json /tmp/b.json && echo "cuerpos idénticos"
```

**Esperado**: ambos 401, mismo cuerpo `Credenciales inválidas`, `diff` sin salida. Comparar también el tiempo con `-w "%{time_total}\n"`: la diferencia debe ser del orden del ruido, no de un orden de magnitud.

## Escenario 3 — la cabecera del contrato se ignora

```bash
curl -s -H "X-Jwt-Secret: lo-que-sea" -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d '{"username":"admin@prueba.local","password":"Admin123!"}' | head -c 40
curl -s -X POST http://localhost:3000/auth/login -H "Content-Type: application/json" -d '{"username":"admin@prueba.local","password":"Admin123!"}' | head -c 40
```

**Esperado**: las dos peticiones devuelven una credencial válida; el valor de la cabecera no cambia nada. Un `GET /auth/login` responde 405.

## Escenario 4 — sin credencial no hay catálogo

```bash
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/products
curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer inventado" http://localhost:3000/products
TOKEN=$(curl -s -X POST http://localhost:3000/auth/login -H 'Content-Type: application/json' -d '{"username":"admin@prueba.local","password":"Admin123!"}' | sed 's/.*"accessToken":"\([^"]*\)".*/\1/')
curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $TOKEN" http://localhost:3000/products
```

**Esperado**: 401, 401 y 200 (o 404 si HU-02 aún no expuso la ruta; lo que importa es que **no** sea 401 con el token válido).

## Escenario 5 — `manager` no escribe

Con el token de `manager@prueba.local`:

```bash
curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:3000/products \
  -H "Content-Type: application/json" \
  -d '{"token":"<token-manager>","upcCode":"012345678905","subcategoryCode":"BEB-AGU"}'
```

**Esperado**: 403 y el catálogo sin cambios (`SELECT count(*) FROM products` igual antes y después). Con el token de `admin`, la misma petición no devuelve 403.

## Escenario 6 — la credencial vence y el rol se lee de la base

```bash
# token vencido: firmar uno con exp en el pasado usando el JWT_SECRET de api/.env
node -e "const j=require('jsonwebtoken');console.log(j.sign({sub:1,username:'admin@prueba.local',role:'admin'},process.env.JWT_SECRET,{expiresIn:'-1s'}))" | xargs -I{} curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer {}" http://localhost:3000/products
```

**Esperado**: 401. Y si se cambia el rol en la base (`UPDATE users SET role='manager' WHERE username='admin@prueba.local'`), el mismo token de administrador deja de poder escribir: 403, sin esperar a que expire.

Al terminar el escenario 6, restaurar el rol (`role='admin'`).

## Suite automatizada

```bash
cd api
pnpm test          # unitarias: verificación de contraseña, armado de la credencial, políticas
pnpm test:e2e      # HTTP real: login, 401, 403, vigencia y rol desde la base
pnpm lint
pnpm build
```
