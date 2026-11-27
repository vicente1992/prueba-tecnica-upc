# AGENTS.md

Technical-test deliverable (full-stack UPC product catalog). Graded on working features, commit history, `ia/` documentation, and a live defense — not just code.

**Source of truth is `PruebaTecnica_Productos_UPC.md`** (stories HU-01..04 mandatory, HU-E1..E3 bonus). Root `README.md` only covers bringing up PostgreSQL and references a `PruebaTecnica_Productos_UPC.pdf` that does not exist. `ia/planes/01-analisis-y-lineamientos.md` records the reasoning behind deliberate deviations from the spec — read it before changing contract behavior.

## Spec-driven flow (Spec Kit)

Installed with `specify-cli` 1.4.5, `opencode` integration, extensions `git` + `agent-context`. The CLI is **not on PATH**: run it as `uvx --from specify-cli specify …` (or `uv tool install specify-cli` once).

- Workflow order: `/speckit.constitution` (once) → `/speckit.specify` → `/speckit.clarify` (optional) → `/speckit.plan` → `/speckit.tasks` → `/speckit.analyze` (optional) → `/speckit.implement`. Commands live in `.opencode/commands/`.
- Artifacts: `.specify/` holds templates, bash helpers, the constitution, extension config, and the active-feature pointer (`.specify/feature.json`, gitignored). Each feature gets `specs/NNN-slug/{spec.md,plan.md,tasks.md}` plus `research.md`, `data-model.md`, `contracts/`, `quickstart.md` when the plan calls for them.
- The `git` extension creates a `NNN-slug` branch before `/speckit.specify` and offers auto-commits at each phase; the `agent-context` extension maintains the `<!-- SPECKIT START -->` block in this file. Never hand-edit inside those markers.
- Write a constitution for **this** project; do not copy extrapago's. Its extra `e2e` extension (Playwright MCP) was deliberately not installed — there is no E2E harness here.
- Spec Kit output does not replace the graded deliverables: `specs/` is the engineering plan, `PruebaTecnica_Productos_UPC.md` remains the business source of truth, and `ia/` must still record the AI decisions.

## Layout

| Path | What it is |
|---|---|
| `api/` | NestJS 12 (Express). Currently bare `nest new` scaffold. **Own `.git` with zero commits.** |
| `front/` | Next.js 16.4 App Router + React 19 + Tailwind 4. Currently `create-next-app` scaffold. |
| `data/productos.csv` | 120 data rows; official business source for the initial load. |
| `ia/` | Required deliverable: `README.md`, `prompts/`, `planes/`. |
| `docker-compose.yml` | PostgreSQL 16 + optional Adminer (`--profile tools`). |

No root workspace: each app installs and runs from its own directory, with its own lockfile (`api` uses **pnpm**, `front` uses **npm**).

## Commands

```bash
# Database (from repo root)
cp .env.example .env && docker compose up -d
docker compose ps                     # db must be (healthy)

# API (from api/) — port 3000
pnpm install
pnpm start:dev
pnpm test                             # single file: pnpm test -- app.controller
pnpm test -- -t "name"                # single test by name
pnpm test:e2e
pnpm lint                             # oxlint --type-aware; NOT eslint
pnpm build

# Front (from front/) — spec expects port 3001
npm install
npm run dev -- -p 3001                # `next dev` alone binds 3000 and collides with the API
npm run lint                          # eslint
npx tsc --noEmit                      # typecheck; no test runner configured
npm run build
```

- Never invoke `jest` directly in `api/`: the scripts wrap it with `--experimental-vm-modules`, which this ESM setup needs.
- DB URL: `postgresql://prueba:prueba123@localhost:5432/productos_upc`.

## Constraints that change your approach

- **Deliverable shape is graded.** Commits must be incremental with Conventional Commit messages (a single squashed commit fails the history criterion). A root `git init` is required: the repo root is not a git repository today, and the existing `api/.git` has no commits. Front history must live in the same public repo.
- **`ia/` is 15% of the grade.** Every AI-assisted decision needs what was accepted, modified, or rejected and why — not just prompts.
- **`README.md` must document**: how to run DB/API/front, the initial-load command, the committed `.env`, test credentials + login example, and a "Supuestos y decisiones" section justifying every deviation.
- **Spec requirements are intentionally unsafe in places** (Front-supplied `X-Jwt-Secret`, plaintext-readable passwords, non-expiring token, `GET /products/:id/delete`, token in body, raw error detail leaked). Do not silently implement them, and do not silently "fix" them: follow the documented posture and update README/`ia/` when the contract changes.
- CORS must accept the front origin; the API runs on 3000, the front on 3001.

## CSV data traps (will corrupt the catalog if handled naively)

- UPC is an **identifier, not a number**: source Id 102 is `010433218194` and must keep its leading zero; as an integer it collides with Id 103 `10433218194`. Store `CHAR(12)` with a digit-only check, despite the spec note suggesting a numeric column.
- `Id` is not unique and cannot be a primary key: Id 2 appears twice (exact duplicate) and Id 50 twice with different products.
- Duplicate UPCs exist (`731135748917`, `778100434956`), plus `4.24E+11` (Excel precision loss), `32871O122691` (letter O), surrounding spaces, lowercase category codes, quoted commas inside descriptions, empty required fields, `2026-02-30`, and a non-ISO date. Parse with a real CSV parser, never `split(',')`.
- Load must be idempotent and report counts (categories/subcategories/products). Full per-row analysis and the proposed `import_rows` + clean-catalog design are in `ia/planes/01-analisis-y-lineamientos.md`.

## Framework version quirks

- **`front/AGENTS.md` is auto-generated** by `next dev` (`node_modules/next/dist/server/lib/generate-agent-files.js`). Do not delete it; commit it with your changes or it reappears as dirty.
- Next 16 config here is non-default: `cacheComponents`, `partialPrefetching`, and Tailwind 4 wired through a Turbopack CSS loader. Consult `front/node_modules/next/dist/docs/` before writing code — this version's APIs differ from most training data. Use `@/*` for root-relative imports.
- **`api/AGENTS.md`** covers NestJS 12: ESM-only packages, `StandardSchemaValidationPipe` (Zod/Valibot) over class-validator, and first-party packages for DB/OpenAPI/health/config. Check it before adding a dependency. `api/tsconfig.json` uses `module: nodenext`, `strict`, and no `strictPropertyInitialization`.
