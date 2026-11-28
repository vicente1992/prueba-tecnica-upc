# Prompt 03 — Auditoría del plan contra el enunciado y el CSV

**Herramienta:** OpenCode (DeepSeek V4.1 Flash)
**Fecha:** 2026-11-27
**Archivos modificados:** el plan de trabajo (v1 → v2, documento interno no versionado: `ia/analisis-y-lineamientos.md`) y `ia/README.md`

## Prompt

> revisa los documentos `ia/planes/01-analisis-y-lineamientos.md` y `PruebaTecnica_Productos_UPC.md`

El plan de trabajo referenciado es el documento interno de análisis; no se versiona en este repositorio. Lo que queda como evidencia es este registro de la revisión y sus correcciones. (La ruta citada en el pedido no corresponde a un archivo del repositorio: el documento de análisis es `ia/analisis-y-lineamientos.md` y está en `.gitignore`.)

## Resultado de la IA

Siete errores u omisiones en el plan y cinco contradicciones del enunciado que el plan no resolvía:

1. La carga se proponía con `npm run import`, pero `api/` usa pnpm y `pnpm import` es un comando nativo de pnpm.
2. El diagnóstico de la fila 118 era incorrecto: no era una coma sin comillas, sino un campo extra que desplaza el UPC real a la columna de categoría.
3. Faltaba aclarar que el segundo par de UPC duplicados es el mismo duplicado del Id 2.
4. No había números esperados de la carga (120 / 9 / 111 / 109 / 5 / 17).
5. Validar el dígito de control como regla dura eliminaría una fila legítima.
6. El plan prescribía `class-validator` cuando NestJS 12 documenta `StandardSchemaValidationPipe` con Zod.
7. La lista de commits estaba desactualizada y en inglés.

Contradicciones identificadas: el token en el body de un `GET` es inejecutable; aplicar roles por verbo HTTP permite que un manager borre; el criterio 7 de HU-02 choca con la auditoría del servidor; "cargar todas las filas" choca con las reglas de obligatoriedad; y el `.env` versionado con `JWT_SECRET` exigido por el enunciado no estaba tratado.

## Seguimiento

> Sii

Interpretado como aprobación de la propuesta de aplicar las correcciones y crear esta documentación.

## Decisión

- **Aceptado:** las siete correcciones y las cinco resoluciones, con los números verificados contra el CSV.
- **Verificado, no aceptado a ciegas:** la afirmación de que el dígito de control de `010433218194` es válido se recalculó y resultó cierta; se mantuvo.
- **Aceptado con matiz:** la validación del dígito de control quedó como advertencia porque solo `600133890832` la incumple.

El plan corregido es la versión 2 del documento y la base de las especificaciones de Spec Kit.
