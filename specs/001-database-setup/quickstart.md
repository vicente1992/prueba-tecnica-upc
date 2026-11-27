# Quickstart — validación de la configuración de la base

Guía ejecutable para comprobar la feature de punta a punta. No contiene implementación: solo pasos, comandos y resultados esperados. Detalles de esquema en [data-model.md](./data-model.md) y de comandos en [contracts/cli.md](./contracts/cli.md).

## Prerrequisitos

- Docker Desktop (o Engine + Compose v2) corriendo.
- Node 22 y pnpm instalados.
- Puertos 5432 libre.
- Repositorio en la rama `001-database-setup`.

## Escenario 1 — Base vacía queda lista (US1, US3)

```bash
# desde la raíz
docker compose up -d
docker compose ps                      # db debe estar (healthy)

cd api
pnpm install
export DATABASE_URL="postgresql://prueba:prueba123@localhost:5432/productos_upc"
pnpm run db:setup
```

**Esperado**

- `Generated Prisma Client`
- `Applying migration ...init` (la primera vez)
- `Seed completado: 2 usuarios`
- Código de salida `0`.

Verificación:

```bash
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "\dt"
docker exec -it prueba-upc-db psql -U prueba -d productos_upc \
  -c "select username, role from users order by username;"
```

**Esperado**: cinco tablas de negocio (`categories`, `subcategories`, `products`, `users`, `import_rows`) más `_prisma_migrations`, y exactamente dos usuarios:

```text
admin@prueba.local   | admin
manager@prueba.local | manager
```

## Escenario 2 — Repetir no duplica (FR-016, SC-003)

```bash
cd api && pnpm run db:setup && pnpm run db:setup
docker exec -it prueba-upc-db psql -U prueba -d productos_upc -c "select count(*) from users;"
```

**Esperado**: ambas ejecuciones con código `0`, la segunda informa `No pending migrations to apply`, y el conteo sigue en `2`.

## Escenario 3 — La base rechaza datos inválidos (US2, SC-002)

Estos insert fallan **por la base**, sin pasar por la API.

```bash
docker exec -i prueba-upc-db psql -U prueba -d productos_upc <<'SQL'
insert into categories(code, name) values ('BEB','BEB'), ('LAC','LAC');
insert into subcategories(code, name, category_code) values ('LAC-LEC','LAC-LEC','LAC');
insert into products(upc_code, subcategory_code, date_added, updated_date, added_by, modified_by)
  values ('010433218194','LAC-LEC','2026-01-15T14:30:00Z','2026-01-15T14:30:00Z','admin','admin');
SQL
```

Luego, cada uno de estos debe fallar:

```sql
-- UPC duplicado  -> SQLSTATE 23505
insert into products(upc_code, subcategory_code, date_added, updated_date, added_by, modified_by)
values ('010433218194','LAC-LEC', now(), now(), 'admin','admin');

-- UPC de 11 dígitos -> SQLSTATE 23514
insert into products(upc_code, subcategory_code, date_added, updated_date, added_by, modified_by)
values ('10433218194','LAC-LEC', now(), now(), 'admin','admin');

-- UPC con letra -> SQLSTATE 23514
insert into products(upc_code, subcategory_code, date_added, updated_date, added_by, modified_by)
values ('32871O122691','LAC-LEC', now(), now(), 'admin','admin');

-- Subcategoría inexistente -> SQLSTATE 23503
insert into products(upc_code, subcategory_code, date_added, updated_date, added_by, modified_by)
values ('600133890832','NO-EXISTE', now(), now(), 'admin','admin');

-- Sin subcategoría -> SQLSTATE 23502
insert into products(upc_code, date_added, updated_date, added_by, modified_by)
values ('600133890832', now(), now(), 'admin','admin');
```

**Esperado**: cinco errores, cada uno con el SQLSTATE indicado. Ningún insert inválido queda en la tabla.

## Escenario 4 — El cero inicial sobrevive (FR-005)

```bash
docker exec -it prueba-upc-db psql -U prueba -d productos_upc \
  -c "select upc_code, length(upc_code) from products;"
```

**Esperado**: `010433218194 | 12`. Si el valor aparece como `10433218194` o con longitud distinta, el tipo está mal.

## Escenario 5 — Reconstrucción desde cero (SC-001)

Cronometrar el escenario completo en una base destruida:

```bash
docker compose down -v && docker compose up -d
cd api && pnpm run db:setup
```

**Esperado**: base lista y dos usuarios en **menos de 5 minutos**, sin pasos manuales ni decisiones.

## Escenario 6 — Un cambio de esquema es aplicable sin perder datos (FR-015, SC-005)

1. Con datos cargados, agregar un campo opcional al schema y generar una migración nueva.
2. Ejecutar `pnpm run db:migrate` sobre la base existente.

**Esperado**: la migración se aplica sin borrar filas, el historial muestra dos migraciones en orden, y una base nueva las aplica todas con `db:setup`.

## Criterio de aprobación

La feature está validada cuando los seis escenarios dan el resultado esperado. Cualquier desvío se registra como fallo del escenario, no como nota al pie.
