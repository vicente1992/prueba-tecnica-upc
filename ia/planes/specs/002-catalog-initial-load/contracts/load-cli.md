# Contrato: comando de carga inicial

**Feature**: `002-catalog-initial-load`

## Invocación

```bash
cd api
pnpm run load                 # usa ../data/productos.csv
pnpm run load -- --file /ruta/a/otro.csv
```

`CATALOG_CSV_PATH` funciona como alternativa al flag (el flag gana).

## Argumentos

| Argumento | Efecto |
|---|---|
| `--file <ruta>` | Archivo a cargar. Relativo al directorio de la API o absoluto. |
| `--json` | Imprime solo el JSON, sin el resumen legible. |
| `--help` | Uso y códigos de salida. |

## Códigos de salida

| Código | Cuándo |
|---|---|
| `0` | La transacción se confirmó. Incluye ejecuciones con filas rechazadas: son un resultado contabilizado. |
| `1` | Fallo de infraestructura: archivo ausente o ilegible, base inaccesible, error inesperado (la transacción revierte). |
| `2` | Argumentos inválidos. |

## Forma del resumen

```json
{
  "file": "/Users/mac/Developer/personal/prueba-tecnica-upc/data/productos.csv",
  "rows": { "total": 120, "loaded": 109, "rejected": 9, "duplicate": 2 },
  "catalog": { "categories": 5, "subcategories": 17, "products": 109 },
  "created": { "categories": 5, "subcategories": 17, "products": 109 },
  "users": { "created": 2, "kept": 0 },
  "rejections": [
    { "line": 113, "upc": null, "codes": ["categoria_requerida"] }
  ],
  "warnings": [
    { "line": 117, "code": "updated_antes_de_added" }
  ]
}
```

- `rows.total` es siempre la cantidad de líneas de datos del archivo.
- `created` informa lo insertado en esta ejecución; en la segunda es `0/0/0`.
- `catalog` son los totales de la base después de la carga.
- `rejections` lista cada fila no incorporada con sus códigos; el detalle completo por fila vive en `import_rows.errors`.

## Motivos de rechazo (`codes`)

| Código | Significado |
|---|---|
| `estructura_invalida` | La línea no tiene exactamente 9 campos |
| `upc_invalido` | No son 12 dígitos numéricos tras normalizar |
| `categoria_requerida` | `CategoryCode` vacío |
| `subcategoria_requerida` | `SubCategoryCode` vacío |
| `subcategoria_no_pertenece` | La subcategoría ya pertenece a otra categoría |
| `fecha_invalida` | Fecha inexistente o fuera de `YYYY-MM-DDTHH:mm:ssZ` |

## Garantías

1. **Atomicidad**: una sola transacción. Si el proceso muere, el catálogo queda como estaba.
2. **Contabilidad total**: `loaded + rejected + duplicate` es igual a las líneas de datos, siempre.
3. **Idempotencia**: la segunda ejecución sale con `created` en cero y los totales de `catalog` no cambian.
4. **Concurrencia**: dos ejecuciones simultáneas se serializan; la segunda ve el trabajo de la primera y no duplica.
5. **Sin conversión numérica del UPC**: se guarda y se compara como texto de 12 caracteres.
6. **Fechas**: las asigna la base; los valores del archivo se validan y quedan en `import_rows.raw`.

## Errores esperados

| Situación | Salida |
|---|---|
| Archivo inexistente | exit 1, mensaje `No se encontró el archivo: <ruta>`, catálogo intacto |
| Base caída | exit 1, mensaje de Prisma, catálogo intacto |
| Encabezado distinto al esperado | exit 1: sin encabezado reconocible no hay mapeo posible |
| Cero filas de datos | exit 0 con `rows.total = 0` y catálogo sin cambios |
