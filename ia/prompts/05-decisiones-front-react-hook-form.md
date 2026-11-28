# Prompt 05 — Manejo de formularios con react-hook-form, decidido por el desarrollador

**Herramienta:** OpenCode (DeepSeek V4.1 Flash)
**Fecha:** 2026-11-27
**Archivos modificados:** `front/components/login-form.tsx`, `front/hooks/use-login-form.ts`, `front/package.json`, `AGENTS.md`, `ia/README.md`, este documento

## Prompt

> genial, para el mandejo de formulario usar https://react-hook-form.com/, y documentar en el AGENTS.md usar react-hook cuando se coonruya un formulario

## Contexto

La primera versión del formulario de acceso se escribió a mano: un `useState` por campo, dos `useRef` sólo para llevar el foco al campo inválido y una función de validación que devolvía un único mensaje para todo el formulario. Funcionaba, pero cada formulario nuevo habría repetido esa estructura y la validación se habría desincronizado entre pantallas. El autor del proyecto eligió una librería y pidió que la regla quede escrita en `AGENTS.md` para que no se re-litigue en la próxima pantalla.

## Decisiones del desarrollador

| # | Decisión | Alternativa descartada | Por qué |
|---|---|---|---|
| 1 | Todo formulario del Front usa **`react-hook-form`**. | Validación a mano con `useState` por campo y `useRef` para el foco. | Concentra en un solo lugar el estado de los campos, las reglas de validación, el estado de envío y el foco del primer campo inválido. Sin eso, cada formulario repite la misma mecánica y las reglas se van separando entre pantallas. |
| 2 | La regla queda **escrita en `AGENTS.md`**, no sólo aplicada en el login. | Dejar la decisión implícita en el código del primer formulario. | El criterio tiene que sobrevivir a la próxima sesión de trabajo, incluida la de otra persona o la de un agente. Una decisión que vive sólo en un archivo se descubre tarde. |
| 3 | Los mensajes de validación local son **por campo**, en español. | Un mensaje único para todo el formulario, como en la primera versión. | El usuario ve junto al campo que debe corregir. El mensaje único obliga a adivinar cuál de los dos campos falló. |
| 4 | El error del **servidor** se mantiene en una región `aria-live` aparte, con el mensaje genérico. | Reutilizar el canal de errores por campo para el 401 del API. | El 401 es deliberadamente genérico para no revelar si la cuenta existe. Mezclarlo con la validación local le daría un detalle que el contrato decidió no dar. |
| 5 | `ONLY_SPACES` se evalúa sobre el **valor original**, sin recortar. | Normalizar con `trim` y validar el resultado. | Una contraseña puede empezar o terminar con espacios legítimamente; lo que no puede es estar compuesta sólo por espacios. Recortar cambia el valor que el usuario escribió. |

| 6 | La librería se usa **dentro de un custom hook** (`front/hooks/use-login-form.ts`); el componente sólo renderiza. | Dejar `useForm`, el envío y el foco dentro de `login-form.tsx`. | La regla de la decisión 2 se aplica al código, no sólo al documento: con la lógica adentro del componente, el login funciona pero el formulario de productos de HU-02 repite el patrón mezclado con el marcado. El hook devuelve datos y callbacks, nunca JSX. |

## Qué aceptó el desarrollador de la propuesta de la IA

- Usar `register()`, `handleSubmit()` y `formState` en lugar de controlar los campos a mano.
- Reemplazar el estado `sending` por `formState.isSubmitting`.
- Mantener `aria-invalid` por campo con su `aria-describedby`, ahora apuntando al mensaje de ese campo.
- Conservar la validación local que evita un viaje al servidor cuando el formulario está incompleto.
- Registrar la decisión en la tabla de `ia/README.md` además de la regla en `AGENTS.md`.

## Qué descartó

- Seguir con `useState` por campo y `useRef` sólo para el foco.
- Un mensaje de error único para todo el formulario.
- Enviar el 401 del servidor por el mismo canal que la validación local.
- Recortar la contraseña antes de validarla.

## Consecuencia sobre el enunciado

Ninguna: el enunciado no fija cómo se construye el formulario. La decisión afecta la mantenibilidad del Front y queda registrada porque el criterio de `ia/` (15% de la nota) premia explicar qué se aceptó, qué se modificó y qué se rechazó del trabajo asistido por IA, no sólo pegar prompts.
