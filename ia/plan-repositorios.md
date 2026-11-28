# Plan — Repositorios inyectables en el acceso a datos

**Estado:** ejecutado (2026-11-27).
**Alcance:** `api/src/catalog`, `api/src/categories`, `api/src/products`, `api/src/auth`, `api/src/users`.
**Contrato HTTP:** sin cambios. Mismas rutas, mismos cuerpos, mismos códigos. El Front no se modifica.

## 1. Problema

El acceso a datos del catálogo vive en funciones sueltas que reciben `prisma` como primer parámetro (`catalog/queries/catalog-queries.ts`, `catalog/writes/product-writes.ts`), repartidas en cuatro archivos con tres bloques de re-export y un alias (`ProductWriteClient = CatalogClient`).

El código es correcto, pero en una defensa técnica se lee como una capa de datos sin encapsular: no hay una clase que un revisor de Nest reconozca como punto de acceso, y `CategoriesService` inyecta `PrismaService` para delegar en una función.

La separación entre datos y HTTP **no se discute**: está registrada en `ia/README.md` (features `005` y `006`) y se conserva. Cambia la forma, no el límite.

## 2. Decisión

Un repositorio por **agregado** o **conjunto de referencia**, y un **módulo** por contexto que los exporta.

`Catalog` es el contexto; adentro hay dos agregados con ciclos de vida distintos:

| Agregado | Naturaleza | Repositorio |
|---|---|---|
| `Product` | Escritura: alta, edición, borrado, auditoría, UPC único | `ProductsRepository` |
| `Category` / `Subcategory` | Datos de referencia sembrados desde el CSV, sólo lectura, sin CRUD | `CategoriesRepository` |

Un tercer repositorio, `UsersRepository`, aplica el mismo patrón fuera del catálogo para probar que la convención no es específica de un módulo.

## 3. Convención (guía para los demás módulos)

| Regla | Motivo |
|---|---|
| Un repositorio por agregado o conjunto de referencia, nunca por tabla | Un repositorio por tabla produce clases de dos métodos que se llaman entre sí |
| El repositorio es el único que inyecta `PrismaService` | Servicios, controllers y providers dejan de conocer Prisma; es el límite que hoy no se ve |
| `@Injectable()`, inyección por constructor, singleton, sin estado | Forma que espera cualquier revisión de Nest |
| Devuelve tipos del dominio, nunca `Prisma.*` en firmas públicas | El mapeo vive en `product-mapper.ts`; el transporte no arrastra tipos del ORM |
| No lanza excepciones HTTP: lanza errores de dominio | El repositorio se reutiliza desde e2e y CLI sin `@nestjs/common`; la traducción queda en el servicio |
| Las lecturas devuelven `null`; sólo las escrituras lanzan not-found | Distingue ausencia de error de negocio |
| Una escritura con más de un statement abre su propia `$transaction` | Nadie transacciona desde el servicio; el repositorio es dueño de su unidad de trabajo |
| Un repositorio puede **leer** una tabla de otro repositorio del mismo contexto cuando la lectura sostiene una invariante de su propia escritura; nunca puede **escribirla** | `ProductsRepository` valida la subcategoría; inyectar un repositorio dentro de otro lleva a transacciones distribuidas |
| Cada tipo se importa del archivo que lo define; sin bloques de re-export | Los tres bloques actuales son la mitad del problema de lectura |
| El contrato (`<modulo>-contract.ts`) contiene tipos y errores; el repositorio, sólo la clase | Una responsabilidad por archivo |

### Trampa de inyección de dependencias

`emitDecoratorMetadata` emite `Object` cuando el tipo del constructor es un alias, una interfaz o un `Pick<…>`. Nest no puede resolver ese token. Por eso:

- el constructor se tipa con la **clase** `PrismaService`;
- dentro de una transacción, el cliente se tipa `Prisma.TransactionClient`;
- un puerto estrecho futuro se implementa con `@Inject(TOKEN)`, no con un alias de tipo.

## 4. Repositorios

### `ProductsRepository` — `api/src/catalog/products.repository.ts`

| Método | Firma | Consumidor |
|---|---|---|
| `listProducts` | `(): Promise<ProductListItem[]>` | `ProductsService` |
| `findProductById` | `(id: number): Promise<ProductDetail \| null>` | `ProductsService` |
| `listProductsBySubcategory` | `(subcategoryCode: string): Promise<ProductSummary[]>` | e2e de integridad de la jerarquía |
| `createProduct` | `(input: ProductWriteInput, actor: ProductWriteActor): Promise<ProductDetail>` | `ProductsService` |
| `updateProduct` | `(id: number, input: ProductWriteInput, actor: ProductWriteActor): Promise<ProductDetail>` | `ProductsService` |
| `deleteProduct` | `(id: number): Promise<void>` | `ProductsService` |

`listProductsBySubcategory` no tiene consumidor HTTP. Se conserva: sostiene la prueba que recorre 5 categorías y 17 subcategorías y contrasta los 109 productos con la tabla. Un export sin ruta no es código muerto cuando una prueba de integridad lo usa.

### `CategoriesRepository` — `api/src/catalog/categories.repository.ts`

| Método | Firma | Consumidor |
|---|---|---|
| `listCategories` | `(): Promise<CategorySummary[]>` | `CategoriesService` |
| `listSubcategories` | `(categoryCode: string): Promise<SubcategorySummary[]>` | `CategoriesService` |

### `UsersRepository` — `api/src/users/users.repository.ts`

| Método | Firma | Consumidor |
|---|---|---|
| `findByUsername` | `(username: string): Promise<UserCredentials \| null>` | `AuthService.login` |
| `findById` | `(id: number): Promise<SessionUser \| null>` | `JwtAuthenticationProvider.authenticate` |

`findByUsername` devuelve `UserCredentials`, el único tipo que incluye `passwordHash`, porque `bcrypt.compare` lo necesita. `findById` selecciona sólo `{ id, username, role }`: hoy el provider trae la fila completa en cada request autenticada y el hash viaja a memoria sin usarse.

## 5. Inventario de archivos

| Archivo | Acción |
|---|---|
| `catalog/catalog-code.ts` | crear (`normalizeCode`, hoy en `csv/normalize-row.ts`) |
| `catalog/catalog-contract.ts` | crear (tipos de lectura y escritura + `ProductWriteError`) |
| `catalog/product-mapper.ts` | mover desde `catalog/queries/` |
| `catalog/products.repository.ts` | crear |
| `catalog/categories.repository.ts` | crear |
| `catalog/catalog.module.ts` | crear (`providers` + `exports` de los dos repositorios) |
| `catalog/queries/catalog-queries.ts` | borrar |
| `catalog/queries/catalog-query-types.ts` | borrar |
| `catalog/writes/product-writes.ts` | borrar |
| `catalog/writes/product-write-types.ts` | borrar |
| `products/products.service.ts` | inyectar `ProductsRepository`; se va `PrismaService` |
| `products/products.controller.ts` | importar tipos desde `catalog-contract` |
| `products/products.module.ts` | importar `CatalogModule` |
| `categories/categories.service.ts` | inyectar `CategoriesRepository`; se va `PrismaService` |
| `categories/categories.controller.ts` | importar tipos desde `catalog-contract` |
| `categories/categories.module.ts` | importar `CatalogModule` |
| `users/users.repository.ts` | crear |
| `users/users-contract.ts` | crear (`UserCredentials`) |
| `users/users.module.ts` | crear (`providers` + `exports`) |
| `auth/auth.service.ts` | inyectar `UsersRepository` |
| `auth/jwt-authentication.provider.ts` | inyectar `UsersRepository` |
| `auth/auth.module.ts` | importar `UsersModule` |
| `test/products/products-service.spec.ts` | reemplazar `vi.mock` por un fake del repositorio |
| `test/catalog/catalog-queries.e2e-spec.ts` | instanciar los dos repositorios del catálogo |
| `test/catalog/product-writes.e2e-spec.ts` | instanciar `ProductsRepository` |

## 6. Orden de commits

Cada commit compila y pasa el gate (`pnpm lint`, `pnpm test`, `pnpm build` en `api/`).

```
1  refactor(catalog): extract code normalization
2  refactor(catalog): consolidate catalog contract and mapper
3  refactor(catalog): add products and categories repositories
4  refactor(products): inject products repository
5  refactor(categories): inject categories repository
6  refactor(auth): extract users repository
7  fix(catalog): make product update atomic
8  fix(catalog): let the database own the updated date
9  docs(ia): record repository decision and supersede 005/006 rows
10 docs(agents): document repository convention
```

Los commits `1` a `6` no cambian comportamiento: mismos `select`, mismo orden, mismas excepciones de dominio. Los commits `7` y `8` sí lo cambian y por eso van separados, con sus pruebas.

## 7. Qué no se migra

| Queda fuera | Motivo |
|---|---|
| `catalog/load/catalog-loader.ts` | Carga batch: parsea, analiza, abre una transacción con `pg_advisory_xact_lock` y escribe 120 filas. No es un repositorio; meterlo en la interfaz obligaría a que cada método aceptara un `tx` |
| `prisma/` | Infraestructura del ORM |
| `authorization/` | No toca la base: decide por método HTTP sobre `user.role` |
| `generated/` | Código generado por Prisma |

## 8. Trampas del refactor

1. `oxlint --type-aware` marca imports muertos en los controllers: hoy importan tipos desde `catalog/queries`.
2. Los e2e construyen `new PrismaClient({ adapter })`, que no es asignable a `PrismaService`; el cast `as unknown as PrismaService` va inline en cada spec porque son dos llamadas y un helper de una línea no agrega un nombre que valga la pena.
3. `products-service.spec.ts` no puede seguir mockeando un módulo que deja de existir: pasa a un objeto fake tipado.
4. `catalog-queries.e2e-spec.ts` y `product-writes.e2e-spec.ts` son la red que demuestra que el refactor no cambió comportamiento; se migran en el mismo commit que borra lo que importan.
5. La transacción de `updateProduct` y la fecha de modificación no entran en el refactor: van en dos commits `fix(catalog)` para que el refactor sea verificable como libre de cambios de comportamiento.

## 9. Registro en `ia/`

| Documento | Qué registra |
|---|---|
| `ia/prompts/07-repositorio-de-catalogo.md` | Prompt, resultado de la IA, y qué se aceptó, modificó y descartó, con motivos |
| `ia/README.md` | Filas nuevas en `006` (corte por agregado, errores de dominio, transacción) y `003` (`UsersRepository`); marca de superación en las filas de `005` y `006` que describían las funciones sueltas |
| `AGENTS.md` | Sección de convención de repositorios, para que las próximas unidades la sigan |
| `README.md` (raíz) | Sin cambios: el contrato HTTP no se modifica |
