# AGENTS.md

Technical-test deliverable (full-stack UPC product catalog). Graded on working features, commit history, `ia/` documentation, and a live defense — not just code.

**Sources of truth, in order:** `PruebaTecnica_Productos_UPC.md` (business: HU-01..04 mandatory, HU-E1..E3 bonus) → `.specify/memory/constitution.md` (ratified rules; prevails over this file) → `README.md` (spec §10 requires it; today it only covers PostgreSQL and links a `PruebaTecnica_Productos_UPC.pdf` that does not exist). Read `ia/README.md` before changing contract behavior: it records every accepted, modified and rejected decision.

## Repo state

- One git repo at the root, branch `main`, remote `git@github.com:vicente1992/prueba-tecnica-upc.git`, clean tree, Conventional Commits. `api/` has **no** nested `.git`; both apps are tracked here.
- No root workspace: no root `package.json` and no CI. `api/` uses **pnpm** (`pnpm-lock.yaml`, lockfile v9); `front/` uses **npm**.
- `api/` and `front/` are still the untouched `nest new` / `create-next-app` scaffolds (`app.controller.ts`, `app/page.tsx`).
- `ia/planes/specs/` holds features 001–006. New features are written there because the resolver scripts under `.specify/` were patched to `ia/planes/specs` (the bash pair honors `SPECIFY_SPECS_DIR`); Spec Kit 1.4.5 has no upstream setting for the specs root.

## Binding decisions (do not re-litigate)

| Decision | Why it matters to you |
|---|---|
| **Prisma** is the ORM (human decision, overrides the plan's earlier TypeORM advice) | `upcCode String @unique @db.Char(12)`; add the `CHECK (upc_code ~ '^[0-9]{12}$')` by hand in the generated migration — Prisma can't express it. `prisma generate` on `postinstall`. |
| Validation: `class-validator` DTOs through `ValidationPipe` (decision 2026-11-27, replaces the earlier Zod-only posture) | A global `ValidationPipe` (`whitelist`, `transform`) is registered in `api/src/bootstrap.ts`; the login body is `LoginDto` (`api/src/auth/login.dto.ts`). A structurally invalid body answers `400` with the DTO messages; only wrong credentials answer the generic `401`, which is where user enumeration would matter. `api/AGENTS.md` still documents `StandardSchemaValidationPipe` for the Zod/Standard-Schema path; that path is not used today. Zod stays for `src/config/env.ts`. |
| Initial load is the CLI **`pnpm run load`** — never a script named `import` | `pnpm import` is a builtin pnpm command that generates `pnpm-lock.yaml`, so an `import` script would be shadowed. |
| Authorization starts from the **HTTP method**: `GET` for `admin` and `manager`, any other method only for `admin`; `@Roles(...)` can narrow one route on top of that | One global guard, so a new write route is admin-only without annotating it, and the four product write handlers still declare `@Roles(Role.admin)` so the intent reads in the controller. The spec's `GET /products/:id/delete` route is **not implemented** (404) because a link that deletes can be fired from any page; deletion is `DELETE /products/:id`. |
| The three `.env` files **are committed** (author decision 2026-11-27, follows spec §10) | Root, `api/` and `front/` ship throwaway dev values identical to their `.env.example`, so the evaluator starts with no setup step; the templates stay as the list of variables. `.gitignore` still ignores them, so a new env file needs an explicit `git add -f`. History: `README.md` item 9. |
| Delivery order: HU-01 → HU-03 → HU-02 → HU-04, extras last | Mandatory stories first; extras score only after they work. |
| Gate per work unit | `pnpm lint` + `pnpm test` + `pnpm build` in `api/`; `npm run lint` + `npx tsc --noEmit` + `npm run build` in `front/`. |

## Spec-driven flow (Spec Kit)

Installed with `specify-cli` 1.4.5, `opencode` integration, extensions `git` + `agent-context`. The CLI is **not on PATH**: run it as `uvx --from specify-cli specify …` (or `uv tool install specify-cli` once).

- Workflow order: `/speckit.constitution` (done) → `/speckit.specify` (next) → `/speckit.clarify` (optional) → `/speckit.plan` → `/speckit.tasks` → `/speckit.analyze` (optional) → `/speckit.implement`. Commands live in `.opencode/commands/`.
- Artifacts: `.specify/` holds templates, helpers, the constitution and `feature.json` (active-feature pointer). Each feature gets `ia/planes/specs/NNN-slug/{spec.md,plan.md,tasks.md}` plus `research.md`, `data-model.md`, `contracts/`, `quickstart.md` when the plan calls for them.
- The `git` extension creates the `NNN-slug` branch before `/speckit.specify` and offers auto-commits per phase; the `agent-context` extension maintains a `<!-- SPECKIT START -->` block in this file — never hand-edit inside the markers (there is none yet).
- Spec Kit output does not replace the graded deliverables: `ia/planes/specs/` is the engineering plan, `PruebaTecnica_Productos_UPC.md` remains the business source of truth, and `ia/` must still record the AI decisions. This repo logs every tooling/AGENTS decision the same way (`ia/prompts/01-agents-md.md`, `02-configuracion-spec-kit.md`): prompt, what was accepted/modified/rejected, and why.
- The extrapago `e2e` extension (Playwright MCP) was deliberately not installed — there is no E2E harness here.

## Layout

| Path | What it is |
|---|---|
| `api/` | NestJS 12 (Express), port **3001**. Catalog, auth and load are implemented. |
| `front/` | Next.js 16.4 App Router + React 19 + Tailwind 4, port **3000**. Login, session and panel implemented. |
| `data/productos.csv` | 120 data rows; official business source for the initial load. |
| `ia/` | Required deliverable (15% of grade): `README.md` + `prompts/`, plus `analisis-y-lineamientos.md` — the developer's private working analysis, kept in the folder but gitignored and never committed. |
| `.agents/skills/` | 13 version-matched vendor skills (`nestjs-*`, `next-*`) pinned by `skills-lock.json`, plus this repo's own `repo-gate` and `ia-decisiones`. |
| `docker-compose.yml` | PostgreSQL 16 + optional Adminer (`--profile tools`). |

## Commands

```bash
# Database (from repo root)
cp .env.example .env && docker compose up -d
docker compose ps                     # db must be (healthy)

# API (from api/) — port 3001
pnpm install
pnpm start:dev
pnpm test                             # single file: pnpm test -- app.controller
pnpm test -- -t "name"                # single test by name
pnpm test:e2e
pnpm lint                             # oxlint --type-aware src/ test/; NOT eslint
pnpm build

# Front (from front/) — port 3000
npm install
npm run dev                           # the script pins -p 3000; the API owns 3001
npm run lint                          # the script is plain `eslint`, not `next lint`
npx tsc --noEmit                      # typecheck; no test runner configured
npm run build
```

- `api/` runs tests with Vitest, not Jest (`pnpm test` → `vitest run`). Do not add Jest: it could not load the `@nestjs/*` ESM packages on Node 22, which is why the repo moved (recorded in `ia/README.md`).
- DB URL: `postgresql://prueba:prueba123@localhost:5432/productos_upc`. Inside the container the CSV is at `/data/productos.csv` (read-only).

## Code style

- **No `/** … */` block comments in code.** No JSDoc headers over a file, a function or a type. Naming and structure carry the intent; an explanation that needs a paragraph belongs in `README.md` ("Supuestos y decisiones") or `ia/README.md`, not in the source.
- **Async flows use `async`/`await`, never `.then()` chains and never `void promise`.** Inside an effect, declare `async function run()` and call it, so the `active` guard reads top to bottom: `front/hooks/use-session-summary.ts` is the reference. `void` is not a way to silence a floating promise, and `Promise<void>` return types are unrelated to this rule.
- A single-line `//` comment is allowed only when it prevents a real defect that the code cannot express by itself (a driver quirk, an order that must not change, a value that looks wrong but is right). If you cannot name the defect it prevents, delete the comment.

## File organization

- **One file, one responsibility.** When a module mixes a contract with behaviour, split it: types and constants in a `<subject>-contract.ts`, behaviour in the module that uses them. `front/lib/session-contract.ts` (key, event, `Session`, `SessionRole`, the type guard) versus `front/lib/session.ts` (decode, derive, persist, subscribe) is the reference; so are `front/lib/api-error-contract.ts` and `front/lib/api-result-types.ts`.
- **A type guard lives next to the union it narrows.** `isSessionRole` sits in `session-contract.ts` because it exists only to turn `unknown` into `SessionRole`; separated, it silently desynchronizes.
- **Keep the import path stable with a re-export.** The implementation re-exports what it moved (`export type { Session, SessionRole } from './session-contract'`) so every consumer keeps importing from the module it always used.
- **Group what forms one contract, split what does not.** `ApiErrorCode`, `ApiError` and `MESSAGES: Record<ApiErrorCode, string>` stay together because the record's exhaustiveness is checked against the union. `login()` and `authorizedFetch()` stay together because they share the base URL and the 401 handling.
- **A helper that wraps one line is noise.** `response.json().catch(() => null)` inline beats a `readPayload()` function used twice. Extract only when the body carries a name worth reading or a rule worth testing once.
- **`unknown` at every external boundary.** Bodies and stored values are typed `unknown` and narrowed explicitly (`typeof accessToken !== 'string'`), never cast to a shape the server or the browser has not proven.
- **Map status codes with a table, not a chain.** `classifyResponse` in `front/lib/api-errors.ts` builds `Record<number, () => ApiError>` and falls back through `??`, so the mapping reads as data; thunks are fine at one call per request, hoist them only if the function ever runs in a loop.

## Data access

- **One repository per aggregate or reference set, never per table.** `ProductsRepository` owns the product reads and writes, `CategoriesRepository` owns the seeded, read-only categories and subcategories, `UsersRepository` owns the user lookups. A repository per table produces two-method classes that call each other.
- **The repository is the only class that injects `PrismaService`.** Services, controllers and authentication providers receive a repository instead; when `CategoriesService` stopped injecting Prisma, the boundary became visible in its constructor. `HealthService` is the one exception: it checks the connection itself, not a table, so it runs `SELECT 1` against `PrismaService`.
- **`@Injectable()`, constructor injection, singleton, no mutable state.** A module provides and exports the repository (`CatalogModule`, `UsersModule`) and the feature module imports that module.
- **Public signatures use domain types, never `Prisma.*`.** The mapping lives in `product-mapper.ts`; types and domain errors live in `<module>-contract.ts` (`catalog-contract.ts`, `users-contract.ts`).
- **Never throw HTTP exceptions from a repository.** Throw the domain error (`ProductWriteError`) and translate it in the service (`WRITE_EXCEPTIONS` plus `translateWriteError`), so e2e specs and the CLI can use the repository without `@nestjs/common`.
- **Reads return `null` when the row is absent; only writes throw not-found.**
- **A write that needs more than one statement opens its own `$transaction`.** `updateProduct` checks existence, subcategory and UPC, updates and rereads inside one transaction; the service never transacts.
- **A repository may read a table that another repository of the same context owns when the read supports an invariant of its own write** (`ProductsRepository` reads `subcategory` to validate the pair); it must never write that table, and a repository never injects another repository.
- **No re-export block whose only job is to forward another file's types.** The `session.ts` re-export stays because it keeps consumers stable through a move; a type still has one home, and new consumers import it there.
- **The constructor parameter must be a class.** `emitDecoratorMetadata` emits `Object` for a type alias or an interface, so `constructor(private readonly prisma: PrismaService)` resolves and `Pick<PrismaClient, …>` does not; a narrow port needs `@Inject(TOKEN)`.
- **An e2e spec that builds a raw `PrismaClient` passes it as `prisma as unknown as PrismaService`, inline.** Two occurrences do not justify a helper.

## Constraints that change your approach

- **Deliverable shape is graded.** History must be incremental with Conventional Commit messages; a single squashed commit fails the history criterion. Front history must live in this same public repo.
- **`ia/` is 15% of the grade.** Every AI-assisted decision needs what was accepted, modified, or rejected and why — not just prompts.
- **`README.md` must document**: how to run DB/API/front, the initial-load command, the `.env` setup step, test credentials + login example, and a "Supuestos y decisiones" section justifying every deviation.
- **Spec requirements are intentionally unsafe in places** (Front-supplied `X-Jwt-Secret`, plaintext-readable passwords, non-expiring token, `GET /products/:id/delete`, token in body, raw error detail leaked). Do not silently implement them, and do not silently "fix" them: follow the documented posture and update README/`ia/` when the contract changes.
- **Every form in `front/` uses `react-hook-form`** (decision 2026-11-27, applies to any form added later, not only login). Declare the field values as a type, register inputs with `register()`, submit through `handleSubmit()`, and read `formState.errors` / `formState.isSubmitting`. Do not track a field with `useState` per input, and do not read the DOM with `useRef` to validate. `front/components/login-form.tsx` is the reference implementation: local rules return a Spanish message per field, the server error keeps its own `aria-live` region, and `isSubmitting` disables the inputs.
- **No large logic inside a component.** A component renders; when the state, the effects or the handlers stop fitting on one screen — more than a couple of `useState`, an async submit flow, a subscription, a redirect decision — move them to a custom hook in `front/hooks/` and keep the component presentational. Every screen with logic follows this: `front/hooks/use-login-form.ts` (form state, submit, per-field rules), `use-session-guard.ts` (session resolution and redirect), `use-session-summary.ts` (authenticated probe, notice, logout), `use-login-page.ts` (the `?next=` decision) and `use-home-redirect.ts`. The matching components and pages only render. A hook returns data and callbacks; it never returns JSX.
- CORS must accept the front origin (`http://localhost:3000`); the API runs on **3001**.

## CSV data traps (will corrupt the catalog if handled naively)

- UPC is an **identifier, not a number**: source Id 102 is `010433218194` and must keep its leading zero; as an integer it collides with Id 103 `10433218194`. Store `CHAR(12)` with a digit-only check, despite the spec note suggesting a numeric column.
- `Id` is not unique and cannot be a primary key: Id 2 appears twice (exact duplicate) and Id 50 twice with different products.
- Duplicate UPCs exist (`731135748917`, `778100434956`), plus `4.24E+11` (Excel precision loss), `32871O122691` (letter O), surrounding spaces, lowercase category codes, quoted commas inside descriptions, empty required fields, `2026-02-30`, and a non-ISO date. Parse with a real CSV parser, never `split(',')`.
- Reject a row by **column count ≠ 9**, not by commas in descriptions: row 118 has an extra ` Pack 2` field that shifts the real UPC into the category column.
- Load must be idempotent and report counts (categories/subcategories/products). The per-row analysis and the `import_rows` + clean-catalog design are documented in `ia/README.md`.

## Framework version quirks

- **`front/AGENTS.md` is auto-generated** by `next dev` (`node_modules/next/dist/server/lib/generate-agent-files.js`). Do not delete it; commit it with your changes or it reappears as dirty.
- Next 16 config here is non-default: `cacheComponents`, `partialPrefetching`, and Tailwind 4 wired through a Turbopack CSS loader. Consult `front/node_modules/next/dist/docs/` before writing code — this version's APIs differ from most training data. Use `@/*` for root-relative imports.
- **`api/AGENTS.md`** covers NestJS 12: ESM-only packages, `StandardSchemaValidationPipe` (Zod/Valibot) over class-validator, and first-party packages for DB/OpenAPI/health/config. Check it before adding a dependency. `api/tsconfig.json` uses `module: nodenext`, `strict`, and no `strictPropertyInitialization`.

## Skills

Framework skills under `.agents/skills/` are pinned to the installed versions (NestJS 12, Next 16.4) and encode breaking changes your training data won't have. Load the matching `SKILL.md` before writing framework code: `nestjs-*` for `api/`, `next-*` for `front/`. Do not edit these skills; they are vendor copies tracked in `skills-lock.json`.

Two skills are written for this repo and are not vendor copies: `repo-gate` (`.agents/skills/repo-gate/SKILL.md`) holds the per-unit gate and its traps; `ia-decisiones` (`.agents/skills/ia-decisiones/SKILL.md`) holds where and how a decision gets recorded in `ia/`.
