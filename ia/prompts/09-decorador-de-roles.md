# Prompt 09 — Decorador de roles sobre el guard por método

**Herramienta:** OpenCode (DeepSeek V4.1 Flash)
**Fecha:** 2026-11-27
**Archivos producidos:** `api/src/authorization/roles.decorator.ts`, `api/src/authorization/write-access.guard.ts`, `api/src/products/products.controller.ts`, `api/test/authorization/write-access-guard.spec.ts`

## Prompt

> se debe realizar la impplementaion en la api para proteger los endpoint con los roles

> Genial, si agregadlo

## Resultado de la IA

- Verificó primero qué existía: `WriteAccessGuard`, registrado como `APP_GUARD`, ya bloqueaba toda escritura a un `manager`, y no había ningún `@Roles` en el código. La protección por roles ya estaba implementada, sólo que sin decoradores.
- Advirtió que el enunciado propone `@Roles('admin')` y que la decisión registrada en `AGENTS.md` autorizaba por método HTTP, así que agregar el decorador sin más iba a dejar dos mecanismos superpuestos.
- Propuso implementarlo como capa que **estrecha** la regla del método, no como reemplazo, y el autor lo aprobó.

## Decisión

- **Aceptado:** `@Roles(Role.admin)` en los cuatro handlers de escritura de productos (`POST`, `PUT`, `PATCH`, `DELETE`). El rol exigido queda visible en el controlador.
- **Aceptado:** el guard lee `ROLES_KEY` con `getAllAndOverride` sobre handler y clase. Si hay roles declarados, los aplica sin mirar el método; si no hay, cae a la regla del método.
- **Modificado:** el decorador no reemplaza la regla del método. Al revés: la regla del método sigue siendo el valor por defecto y el decorador sólo puede endurecerla. Así una ruta de escritura nueva queda cerrada al `admin` aunque nadie se acuerde de anotarla, que es el agujero que la decisión original evitaba.
- **Modificado:** el guard sigue dejando pasar la petición anónima. Autenticación responde `401` antes de que autorización opine; si el guard respondiera `403` a un anónimo, el contrato cambiaría y las pruebas de login dejarían de ser ciertas.
- **Descartado:** reemplazar la regla por método por decoradores obligatorios en cada ruta. Convierte cada endpoint nuevo en una oportunidad de olvido.
- **Descartado:** un segundo guard dedicado a roles. Dos guards globales sobre la misma petición duplican el orden de ejecución y no agregan ninguna regla que el primero no pueda expresar.
- **Descartado:** un decorador por permiso (`@RequiresPermission('products:write')`). Hay dos roles y una sola distinción lectura/escritura; un catálogo de permisos es infraestructura sin uso.

## Verificación

`pnpm lint` limpio, `pnpm test` 8 archivos / 54 pruebas en verde (seis nuevas en `write-access-guard.spec.ts`), `pnpm build` correcto. El e2e ya probaba el `403` del manager sobre escritura y sigue pasando.
