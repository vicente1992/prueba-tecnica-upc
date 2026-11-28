---
name: ia-decisiones
description: "Trigger: ia/, documentar decisión, registrar prompt, decisión del autor, desviación del enunciado. Record AI-assisted decisions in ia/ with what was accepted, modified or rejected and why."
license: UNLICENSED
metadata:
  author: "vicente1992"
  version: "1.0"
---

# ia/ decisions

## Activation Contract

Load when an AI-assisted decision changes the product, the contract, the tooling or the process, and when asked to document one. `ia/` is 15% of the grade: a saved prompt alone is not a record.

## Hard Rules

- Every entry states what was decided, why, and what was rejected. A row without a discarded alternative is incomplete.
- Feature decisions go in the table of `ia/README.md` under `## Decisiones de la feature \`NNN-slug\``, columns `| Decisión | Motivo | Alternativa descartada |`.
- Session and tooling prompts go in `ia/prompts/NN-slug.md`, numbered after the last existing file.
- Read the active feature's section before changing contract behavior: an existing row is updated or superseded explicitly, never contradicted silently.
- Preserve attributions such as "decisión del autor" and dates like "decisión 2026-11-27" as written.
- Never write credentials, tokens or secret values.
- `ia/analisis-y-lineamientos.md` is private and gitignored: never commit it, never move it out of `ia/`.

## Decision Gates

| What changed | Record in |
|---|---|
| Business rule, contract, data model, security posture | `ia/README.md` feature table |
| Tool, config, workflow or AGENTS.md rule | `ia/prompts/NN-slug.md`, plus a row if it changes behavior |
| Deviation from `PruebaTecnica_Productos_UPC.md` | `README.md` "Supuestos y decisiones" and an `ia/README.md` row |
| Private working analysis | `ia/analisis-y-lineamientos.md` (gitignored) |

## Execution Steps

1. Read the `## Decisiones de la feature` section of `ia/README.md` for the active feature.
2. If it does not exist, append the heading using the slug from `ia/planes/specs/NNN-slug/`.
3. Append one row: decision (bold the lever), motivo, alternative discarded.
4. If the change alters the HTTP contract or deviates from the statement, add the numbered item in `README.md` "Supuestos y decisiones".
5. If the decision came from a tooling prompt, create `ia/prompts/NN-slug.md` with the prompt, then accepted, modified and rejected with reasons.

## Output Contract

Report the files touched and the exact row or section added. If nothing was recorded because the change was mechanical, say so and why.
