---
layer: L1a
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: []
status: Approved
---

**Goal.** Every later layer runs G1 and G2 on the whole repo (web tests and admin component tests in a DOM included),
with the dependency direction, the table-free contract rule and the client-vocabulary scan already enforced.

**Skills.** `tc96-backend:bun-workspace`, `tc96-backend:bun-test-build`, `tc96-core:scaffold-sdd-scripts`,
`tc96-core:test-design`

**Consumes.**
- test command and PGlite — `package.json:24`, `packages/infra/database/src/testing.ts:12-21`
- lint block — `vite.config.ts`

### Provides

- **G1 command**: `bun run lint` + `vp check` + `bun run typecheck`; **G2 command**: `bun run test` (every workspace
  package, `apps/web` included); `bun run test:pg` unchanged. Both wired in `sdd.config.sh` for the orchestrator.
- **Admin component tests**: a DOM preload in `apps/admin/bunfig.toml`, so `bun test` there renders components and
  hooks; no DOM at the root or in packages.
- **Web tests**: `apps/web` has `test` and `typecheck` scripts and a committed `.env.example` with `PUBLIC_API_URL`
  and `PUBLIC_ADMIN_URL` (local defaults on their ports).
- **Root `catalog`**: versions shared by two or more packages referenced as `catalog:`.
- **Lint rules**, by package glob so later packages are covered on creation:
  `packages/*` never imports `apps/*`; `packages/infra/*` never imports `packages/core/*`; the cross-cutting packages
  (`@tc96/activity`, `@tc96/tags`, `@tc96/links`, `@tc96/saved-views`, `@tc96/documents`) import no domain package
  (`@tc96/tasks`, `@tc96/agenda`, `@tc96/notes`); `packages/core/*/src/contract/query.ts` imports only `zod` and other
  `@tc96/*/contract/query`; `apps/admin` value-imports, from any core package, only `contract/query`.
- **Vocabulary scan**: a test that fails on any term of the vocabulary's "client vocabulary" outside `.specs/`.

### Must hold

- Client vocabulary absent from the template from the first layer on — AC-52
- Dependency direction as stated — ADR-0001 Consequences (direction), ADR-0002 §5, ADR-0005 §5
- `query.ts` bans `@tc96/database`, `drizzle-orm`, sibling contract files, `@tc96/env`, `@tc96/observability`, `bun`,
  `node:*`; the admin override covers every core package, not only `@tc96/users` — ADR-0006 Decision
- The DOM is scoped to the apps — ADR-0008 Decision 1
- `bun run test` needs no database and no network; no test reads a developer's `.env` — AC-51

### Free to decide

DOM library, catalog contents, how the scan lists files, `sdd.config.sh` layout, and how the admin override bans
every core package (negated group or one entry per package), settled by I01 (gap Q21).

### Checks

- **C01** (AC-52) the tracked tree outside `.specs/` holds none of the client terms (case-insensitive, identifiers and
  pt-BR words); a planted `lawsuitId` or `@lemind/` fails the scan · `static`
- **I01** (—) a planted import of each forbidden kind fails `bun run lint`: infra → core, cross-cutting → domain,
  `query.ts` → `@tc96/database`, `drizzle-orm`, `./entity`, `@tc96/env`, `bun`, `node:fs`; admin value import of
  `@tc96/database`, `@tc96/users` or `@tc96/workspaces/contract`; the same admin imports as `import type`, and a value
  import of `@tc96/workspaces/contract/query`, pass · `static`
- **I43** (—) only `apps/*/bunfig.toml` preloads a DOM; the root `bunfig.toml` does not · `static`
- **C02** (AC-51) with no `TEST_POSTGRES_URL` and no `CLOUDFLARE_*`, `bun run test` reaches `apps/web` and one admin
  component test and passes offline · `component`

### Surface, size, done

- **Surface:** root `package.json`, `bunfig.toml`, `vite.config.ts`, `sdd.config.sh`,
  `apps/web/{package.json,.env.example,test}`, `apps/admin/{bunfig.toml,test}`, root `test/`; widened by the owner on
  2026-10-31 after review: every workspace `package.json` and `bun.lock` (versions moved to the root `catalog:`),
  `apps/api/README.md` (vocabulary scan, AC-52) and `apps/web/tsconfig.json` (web tests)
- **Size:** about 220 lines; tooling family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
