# Contrato de comandos — preparación de la base

Superficie que expone esta feature. Todo se ejecuta desde `api/`.

## Variables de entorno requeridas

| Variable | Requerida | Ejemplo |
|---|---|---|
| `DATABASE_URL` | sí | `postgresql://prueba:prueba123@localhost:5432/productos_upc` |
| `PORT` | no (default `3000`) | `3000` |

Si `DATABASE_URL` falta o no es una URL válida, el proceso termina con código 1 y un mensaje que nombra la variable, antes de intentar conectarse.

## Comandos

### `pnpm run db:generate`

Genera el cliente de Prisma. No toca la base. Se ejecuta automáticamente en `postinstall`.

- Salida esperada: `Generated Prisma Client`.
- Código de salida: `0` en éxito, `1` si el schema no es válido.

### `pnpm run db:migrate`

Aplica las migraciones pendientes sobre la base configurada (`prisma migrate deploy`).

- Idempotente: si no hay migraciones pendientes, informa `No pending migrations to apply` y sale con `0`.
- Código de salida: `1` si la base no está disponible o una migración falla. En ese caso no deja migraciones a medio aplicar: Postgres ejecuta cada migración en transacción.
- **Nunca** se usa `prisma db push` en este camino.

### `pnpm run db:seed`

Crea o conserva las cuentas iniciales.

- `admin@prueba.local` → rol `admin`
- `manager@prueba.local` → rol `manager`

Comportamiento: `upsert` por `username`. Si la cuenta ya existe, **no** modifica su contraseña ni su rol.

- Salida esperada: `Seed completado: 2 usuarios`.
- Idempotente: dos ejecuciones dejan exactamente 2 filas en `users`.

### `pnpm run db:setup`

**El único paso documentado en el README** (FR-014). Encadena `db:generate` → `db:migrate` → `db:seed`.

- Sobre una base vacía: crea el esquema y las 2 cuentas.
- Sobre una base ya preparada: no cambia nada y sale con `0`.
- Código de salida: `1` ante cualquier fallo, sin continuar al siguiente paso.

### `pnpm run db:reset` (solo desarrollo)

Borra y recrea el esquema, y vuelve a sembrar. **Destructivo.** No forma parte del camino de entrega y no se documenta en el README como paso de instalación.

- Requiere confirmación explícita en la terminal; sin ella sale con `1` sin tocar nada.

## Garantías del contrato

1. Cualquier comando que falle devuelve código distinto de cero. Ningún fallo es silencioso.
2. Ningún comando de preparación borra datos existentes, salvo `db:reset`, que es explícito y de desarrollo.
3. `db:setup` es seguro de repetir: mismo estado final, sin duplicados.
4. Los comandos no requieren variables distintas de `DATABASE_URL`.

## Ejemplo de uso

```bash
cd api
export DATABASE_URL="postgresql://prueba:prueba123@localhost:5432/productos_upc"
pnpm run db:setup
# Generated Prisma Client
# No pending migrations to apply        (o: Applying migration 20261127120000_init)
# Seed completado: 2 usuarios
```
