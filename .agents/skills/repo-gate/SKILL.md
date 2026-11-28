---
name: repo-gate
description: "Trigger: gate, verificación, lint, test, build, antes de commitear, correr pruebas. Run this repo's per-work-unit checks in api/ and front/ and report observed results."
license: UNLICENSED
metadata:
  author: "vicente1992"
  version: "1.0"
---

# Repo gate

## Activation Contract

Load before claiming a change is done, before committing a work unit, or when asked to verify. The gate is per app: `api/` and `front/` are independent unless the change crosses the HTTP contract.

## Hard Rules

- `api/` uses **pnpm**; `front/` uses **npm**. Never mix them.
- Never call the test runner directly in `api/`; use the `pnpm test` scripts.
- `api/` lint is `oxlint --type-aware`, not eslint. `front/` lint is plain `eslint`, not `next lint`.
- `front/` has **no test runner**. Do not add one to satisfy the gate.
- Never `git add -f api/.env`; it is gitignored on purpose.
- A gate passes only with observed output. Never report a command you did not run.

## Decision Gates

| Change touches | Run |
|---|---|
| `api/` code | `pnpm lint`, `pnpm test`, `pnpm build` |
| `api/` handler, query or migration | the three above, plus `pnpm test:e2e` with the DB healthy |
| `front/` code | `npm run lint`, `npx tsc --noEmit`, `npm run build` |
| shared contract (API response shape) | both gates, then the screen against the running API |

Database, from the repo root: `cp .env.example .env && docker compose up -d`; require `docker compose ps` to show `(healthy)` before e2e. The e2e suite is Vitest, serial, against one shared PostgreSQL.

## Execution Steps

1. In `api/`: `pnpm lint` → `pnpm test` → `pnpm build`, in that order.
2. Single file: `pnpm test -- test/products/products-service.spec.ts`. Single test: `pnpm test -- -t "name"`.
3. If the change touches DB or HTTP behavior: `pnpm test:e2e` (port 3001 is not needed; Supertest drives the app in-process).
4. In `front/`: `npm run lint` → `npx tsc --noEmit` → `npm run build`.
5. On failure, stop and report the failing command with its first error line; never make a check pass by disabling it.

## Output Contract

Return one line per command, grouped by app: `<command>: <observed result>`, then the failure that blocks the unit, if any.
