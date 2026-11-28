# Quickstart: validar la gestión de productos

**Feature**: `006-product-crud`

Guía de validación, no de implementación: cada escenario dice qué hacer, qué observar y qué lo invalida. El detalle de campos y códigos está en [contracts/products-write-api.md](./contracts/products-write-api.md), [contracts/categories-api.md](./contracts/categories-api.md) y [data-model.md](./data-model.md).

## Prerrequisitos

```bash
# 1. Base de datos levantada y sana
docker compose up -d && docker compose ps      # db debe estar (healthy)

# 2. API con el catálogo cargado
cd api && pnpm install
pnpm run load                                  # idempotente; imprime conteos
pnpm start:dev                                 # http://localhost:3001

# 3. Front
cd front && npm install && npm run dev         # http://localhost:3000
```

Credenciales de prueba (seed de la feature 003): `admin@prueba.local` / `Admin123!` y `manager@prueba.local` / `Manager123!`.

Los UPC de los escenarios empiezan con `9900000000`; el catálogo real no usa ese prefijo. Si un escenario se corta a la mitad, se limpia con:

```bash
# En api/, con el token de admin
curl -s -H "Authorization: Bearer $TOKEN" http://localhost:3001/products \
  | jq -r '.[] | select(.upcCode | startswith("9900000000")) | .id' \
  | xargs -I{} curl -s -o /dev/null -X DELETE -H "Authorization: Bearer $TOKEN" http://localhost:3001/products/{}
```

## Escenario A — Categorías para el formulario

```bash
TOKEN=$(curl -s -X POST http://localhost:3001/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin@prueba.local","password":"Admin123!"}' | jq -r .accessToken)

curl -s -H "Authorization: Bearer $TOKEN" http://localhost:3001/categories | jq 'length'
curl -s -H "Authorization: Bearer $TOKEN" http://localhost:3001/categories/BEB/subcategories | jq 'length'
```

**Esperado**: la lista de categorías del catálogo cargado y las subcategorías de `BEB`, cada una con `code`, `name` y `categoryCode`. Un código inexistente devuelve `[]`, no `404`.

**Invalida el escenario**: `401` con un token válido, subcategorías de otra categoría o un `404` para un código desconocido.

## Escenario B — Crear por API

```bash
ID=$(curl -s -X POST http://localhost:3001/products \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"990000000017","upcDescription":"Producto de prueba","categoryCode":"BEB","subCategoryCode":"BEB-JUG"}' \
  | jq -r .id)

curl -s -H "Authorization: Bearer $TOKEN" http://localhost:3001/products/$ID | jq
curl -s -H "Authorization: Bearer $TOKEN" http://localhost:3001/products \
  | jq '[.[] | select(.upcCode == "990000000017")] | length'
```

**Esperado**: `201` con el producto creado; `addedBy` y `modifiedBy` iguales al usuario de la sesión; `dateAdded` y `updatedDate` del servidor en ISO 8601 UTC; y `1` al buscar el UPC en el listado. Si el cuerpo enviara `addedBy` o `dateAdded` falsos, se ignoran.

**Invalida el escenario**: el UPC pierde caracteres, `addedBy` refleja un valor enviado por el cliente, o el producto no aparece en el listado.

## Escenario C — Validación de forma y de combinación

```bash
# Sin upcCode (400, nombra el campo)
curl -s -X POST http://localhost:3001/products \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"categoryCode":"BEB","subCategoryCode":"BEB-JUG"}' | jq -c .

# UPC de 11 dígitos (400)
curl -s -X POST http://localhost:3001/products \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"99000000001","categoryCode":"BEB","subCategoryCode":"BEB-JUG"}' | jq -c .

# Subcategoría de otra categoría (400)
curl -s -X POST http://localhost:3001/products \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"990000000025","categoryCode":"LIM","subCategoryCode":"BEB-JUG"}' | jq -c .
```

**Esperado**: tres `400`; los dos primeros con la lista de mensajes del `ValidationPipe` nombrando `upcCode`; el tercero con `errorCode: "INVALID_CATEGORY_COMBINATION"`. Ningún producto nuevo en el catálogo.

**Invalida el escenario**: un `500`, un `201` o un mensaje que no permita saber qué campo corregir.

## Escenario D — UPC duplicado

```bash
curl -s -X POST http://localhost:3001/products \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"990000000017","upcDescription":"Otro","categoryCode":"BEB","subCategoryCode":"BEB-JUG"}' | jq -c .

curl -s -H "Authorization: Bearer $TOKEN" http://localhost:3001/products \
  | jq '[.[] | select(.upcCode == "990000000017")] | length'
```

**Esperado**: `409` con `errorCode: "UPC_ALREADY_EXISTS"` y una sola fila con ese UPC. Repetir el escenario C del duplicado con dos peticiones simultáneas deja exactamente una fila: la restricción `UNIQUE` es la autoridad.

**Invalida el escenario**: `201`, `500` o dos filas con el mismo UPC.

## Escenario E — Editar por API

```bash
sleep 1.1   # updatedDate tiene precisión de segundos
curl -s -X PUT http://localhost:3001/products/$ID \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"990000000017","upcDescription":"Actualizado por PUT","categoryCode":"BEB","subCategoryCode":"BEB-JUG"}' | jq

curl -s -X PATCH http://localhost:3001/products/$ID \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"990000000017","upcDescription":"Actualizado por PATCH","categoryCode":"BEB","subCategoryCode":"BEB-JUG"}' | jq

curl -s -o /dev/null -w 'inexistente: %{http_code}\n' -X PUT http://localhost:3001/products/999999 \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"990000000041","categoryCode":"BEB","subCategoryCode":"BEB-JUG"}'
```

**Esperado**: `200` en ambos verbos con la descripción actualizada; `updatedDate` y `modifiedBy` refrescados; `dateAdded` y `addedBy` conservados; `404 PRODUCT_NOT_FOUND` para el inexistente.

**Invalida el escenario**: `dateAdded` cambia, el `PUT` y el `PATCH` responden distinto, o el inexistente contesta `500`.

## Escenario F — Eliminar por API

```bash
curl -s -o /dev/null -w 'DELETE: %{http_code}\n' -X DELETE http://localhost:3001/products/$ID \
  -H "Authorization: Bearer $TOKEN"
curl -s -o /dev/null -w 'repetir: %{http_code}\n' -X DELETE http://localhost:3001/products/$ID \
  -H "Authorization: Bearer $TOKEN"
curl -s -H "Authorization: Bearer $TOKEN" http://localhost:3001/products \
  | jq '[.[] | select(.upcCode == "990000000017")] | length'
```

**Esperado**: `204` sin cuerpo, luego `404` y `0` filas con ese UPC.

## Escenario G — Un manager no escribe

```bash
MTOKEN=$(curl -s -X POST http://localhost:3001/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"manager@prueba.local","password":"Manager123!"}' | jq -r .accessToken)

BEFORE=$(curl -s -H "Authorization: Bearer $MTOKEN" http://localhost:3001/products | jq 'length')

curl -s -o /dev/null -w 'crear:  %{http_code}\n' -X POST http://localhost:3001/products \
  -H "Authorization: Bearer $MTOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"990000000033","categoryCode":"BEB","subCategoryCode":"BEB-JUG"}'
curl -s -o /dev/null -w 'editar: %{http_code}\n' -X PUT http://localhost:3001/products/1 \
  -H "Authorization: Bearer $MTOKEN" -H 'Content-Type: application/json' \
  -d '{"upcCode":"010433218194","categoryCode":"BEB","subCategoryCode":"BEB-JUG"}'
curl -s -o /dev/null -w 'borrar: %{http_code}\n' -X DELETE http://localhost:3001/products/1 \
  -H "Authorization: Bearer $MTOKEN"

AFTER=$(curl -s -H "Authorization: Bearer $MTOKEN" http://localhost:3001/products | jq 'length')
echo "$BEFORE / $AFTER"
```

**Esperado**: `403 FORBIDDEN` en las tres y el mismo conteo antes y después.

## Escenario H — Crear desde el modal, sin cambiar de pantalla

1. Abrir `http://localhost:3000/login` e ingresar como `admin@prueba.local`.
2. Ir a **Productos**. La URL debe quedar en `/products`.
3. Elegir **Nuevo producto**: se abre el modal sobre el listado.
4. Enviar vacío: aparecen los errores de `upcCode`, `categoryCode` y `subCategoryCode` junto a los campos, sin llamada al API.
5. Elegir una categoría: el desplegable de subcategorías se habilita con las de esa categoría. Cambiar de categoría limpia la subcategoría elegida.
6. Cargar UPC `990000000017`, descripción vacía y una subcategoría válida; guardar.

**Esperado**: el modal se cierra, el listado se actualiza sin recargar la página y la fila nueva aparece con "Sin descripción" y las fechas de alta y modificación. `Esc` cierra el modal sin guardar y devuelve el foco al botón.

**Invalida el escenario**: la URL cambia a otra ruta, hay que recargar a mano para ver la fila, o el listado queda con datos viejos.

## Escenario I — Editar desde la fila

1. Con el producto del escenario H en la tabla, elegir **Editar** en su fila.
2. El modal aparece precargado con UPC, descripción, categoría y subcategoría; no pide ni muestra fechas ni usuarios de auditoría, porque los fija el servidor.
3. Cambiar la descripción y guardar.

**Esperado**: misma fila con la descripción nueva y `Modificación` posterior a `Alta`. Probar también: cambiar el UPC al de otro producto existente dispara el aviso de duplicado sin escribir, y cancelar deja la fila intacta.

## Escenario J — Eliminar con confirmación

1. Elegir **Eliminar** en la fila del producto de prueba.
2. Cancelar: la fila sigue.
3. Repetir y confirmar.

**Esperado**: el diálogo identifica el producto (UPC y descripción); cancelar no escribe nada; confirmar hace desaparecer la fila y el conteo del listado baja en uno.

## Escenario K — Sesión vencida durante una escritura

1. Con la pantalla abierta, borrar `prueba-upc.session` de `localStorage`.
2. Intentar crear o eliminar desde la interfaz.

**Esperado**: redirección a `/login` con `?next=%2Fproducts`, sin mensaje de éxito y sin cambios en el catálogo.

## Gate de calidad

```bash
# API
cd api && pnpm lint && pnpm test && pnpm test:e2e && pnpm build

# Front
cd front && npm run lint && npx tsc --noEmit && npm run build
```

**Esperado**: sin errores ni advertencias nuevas; las suites HTTP requieren la base levantada y el catálogo cargado, y dejan el catálogo como estaba (limpian los UPC `9900000000*`).

## Documentación a actualizar al cerrar

- `README.md`: rutas de escritura, campos de la petición (`subCategoryCode`), respuestas de error y las cuatro desviaciones (auditoría del servidor, credencial en cabecera, error sin detalle técnico, `GET .../delete` en 404).
- `ia/README.md`: fila de la feature 006 con las decisiones de [research.md](./research.md), incluida la asimetría de nombres y el retiro del aviso del panel.
