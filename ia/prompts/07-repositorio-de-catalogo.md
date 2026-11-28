# Prompt 07 — Repositorios inyectables en el acceso a datos

**Herramienta:** OpenCode (DeepSeek V4.1 Flash)
**Fecha:** 2026-11-27
**Archivos producidos:** `api/src/catalog/catalog-code.ts`, `api/src/catalog/catalog-contract.ts`, `api/src/catalog/product-mapper.ts` (movido desde `queries/`), `api/src/catalog/products.repository.ts`, `api/src/catalog/categories.repository.ts`, `api/src/catalog/catalog.module.ts`, `api/src/users/users-contract.ts`, `api/src/users/users.repository.ts`, `api/src/users/users.module.ts`, los servicios y módulos de `products/`, `categories/` y `auth/`, y los tests `products-service.spec.ts`, `auth-service.spec.ts`, `catalog-queries.e2e-spec.ts` y `product-writes.e2e-spec.ts`. El plan completo quedó en `ia/plan-repositorios.md`.

## Prompt

> que opinas de cambiar estas queries por un repositorio

> LO que pasa es que eso se ve muy enrredadoo y no es el estandar de nestjs y estoy en una prueba tecnica

> Y si se crea un catalogo repporsitory y un producto repprosity ?

> Sii, y que sirva de guia ppara los demas modulos

## Resultado de la IA

1. La primera respuesta **recomendó no hacer el cambio**: el código ya era un repositorio en forma funcional —funciones que reciben el cliente como primer parámetro, un `CatalogClient` acotado a tres tablas, tipos de dominio en las respuestas y la traducción a HTTP aislada en `products.service.ts`—.
2. Corrigió una premisa equivocada del autor: **un repositorio con clase no es el estándar de NestJS**. Nest impone módulos, providers e inyección de dependencias; los repositorios son una convención de las recetas de Prisma. El argumento defendible es otro: el código no se lee como los proyectos Nest que el evaluador ya vio.
3. Al aparecer la restricción real —la entrega se defiende en vivo— **invirtió la recomendación**: en una prueba técnica la legibilidad por convención pesa más que la pureza del estilo funcional.
4. Retiró un argumento propio: había afirmado que una clase que inyecta `PrismaService` complica las transacciones. Es falso en este alcance; no hay transacciones que crucen repositorios.
5. Diagnosticó el problema de lectura: no era el estilo funcional, sino **cuatro archivos, tres bloques de re-export y un alias** (`ProductWriteClient = CatalogClient`).
6. Propuso primero **un único `CatalogRepository`**. El autor propuso separar catálogo y productos, y la IA aceptó el corte con un argumento: `Product` es un agregado con escritura y `Category`/`Subcategory` son datos de referencia de sólo lectura. Un solo repositorio le daba a `CategoriesService` seis métodos de productos que nunca usa.
7. La primera propuesta de plan ubicaba el cast de los e2e en `api/test/fixtures/`. Se implementó inline —`prisma as unknown as PrismaService`— porque son dos llamadas y un helper de una línea no se justifica.

## Decisión

### Aceptado

- **Repositorio como clase `@Injectable()`** con `PrismaService` en el constructor, provisto y exportado por un módulo.
- **Un repositorio por agregado o conjunto de referencia**, no por tabla: `ProductsRepository`, `CategoriesRepository` y `UsersRepository`.
- **`CatalogModule` y `UsersModule`** con `providers` y `exports`; los módulos de feature los importan. Es la parte que se lee como Nest.
- **Los errores de dominio se lanzan en el repositorio y se traducen en el servicio.** El repositorio queda usable desde los e2e y el cargador sin arrastrar `@nestjs/common`.
- **La escritura con más de un statement abre su propia `$transaction`**; nadie transacciona desde el servicio.
- **Sin bloques de re-export**: cada tipo se importa del archivo que lo define. El contrato vive en `catalog-contract.ts` y `users-contract.ts`; el repositorio, sólo la clase.
- **`findById` de usuarios con selección acotada**: `{ id, username, role }`. El hash sólo lo pide el login, que lo necesita para comparar.

### Modificado

| Lo que generó la IA | Por qué se cambió | Qué se hizo |
|---|---|---|
| "No lo hagas, ya es un repositorio funcional" | El argumento arquitectónico era válido, pero no era el único criterio: la entrega se defiende y la forma convencional pesa | Se hizo el refactor, con el motivo real registrado: legibilidad para la defensa, no corrección del diseño anterior |
| "Una clase con `PrismaService` complica las transacciones" | Falso en este alcance; la objeción aplicaba a transacciones que cruzan repositorios, que no existen | El repositorio es dueño de su transacción, dentro de `updateProduct` |
| Un único `CatalogRepository` para todo el catálogo | Mezcla dos ciclos de vida: escritura del producto y datos de referencia de sólo lectura | Dos repositorios y un módulo que exporta ambos |
| El cast de los e2e centralizado en `api/test/fixtures/` | Son dos llamadas; un helper de una línea no aporta un nombre que valga la pena | `new ProductsRepository(prisma as unknown as PrismaService)` inline en cada spec |
| El arreglo de la transacción dentro del commit de refactor | Mezclar un cambio de comportamiento con un refactor impide demostrar que el refactor no rompió nada | Commit separado `fix(catalog): make product update atomic` |

### Descartado

- **Clase wrapper 1:1 sin módulo.** Ni patrón ni funciones: la clase no aportaría nada que la función no diera.
- **Un repositorio por tabla.** `CategoryRepository` y `SubcategoryRepository` serían clases de dos métodos que se llaman entre sí.
- **Migrar `catalog-loader.ts`.** Es una carga batch: parsea, analiza, abre una transacción con `pg_advisory_xact_lock` y escribe 120 filas. No es un repositorio, y meterlo en la interfaz obligaría a que cada método aceptara un `tx`.
- **Un `CatalogService` intermedio.** Tres capas para ocho métodos cuando `ProductsService` y `CategoriesService` ya son la capa HTTP.
- **`CatalogClient` como tipo del constructor.** `emitDecoratorMetadata` emite `Object` para un alias y Nest no resuelve el token; el constructor se tipa con la clase `PrismaService`.
- **Un repositorio dentro de otro repositorio.** `ProductsRepository` lee `subcategory` para validar la pertenencia; inyectar `CategoriesRepository` habría abierto la puerta a transacciones distribuidas. La regla quedó escrita: un repositorio puede leer una tabla que otro posee cuando la lectura sostiene una invariante de su propia escritura, nunca escribirla.
- **Borrar `listProductsBySubcategory` porque no tiene consumidor HTTP.** Se evaluó y se descartó: sostiene la prueba de integridad que recorre 5 categorías y 17 subcategorías y contrasta los 109 productos con la tabla. Un export sin ruta no es código muerto cuando una prueba de integración lo usa; borrarlo se llevaba cinco pruebas, una de ellas la única que verifica que no haya productos huérfanos.
- **Enviar `updatedDate` desde el repositorio.** El trigger `products_set_updated_date` ya la fuerza; el `new Date()` era peso muerto y contradecía la propiedad de las fechas registrada en la feature `006`. Se quitó en `fix(catalog): let the database own the updated date`.
