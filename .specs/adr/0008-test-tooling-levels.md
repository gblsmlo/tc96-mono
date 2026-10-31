# 0008. Component tests run under `bun test` in a DOM; a Playwright suite runs apart, as `test:e2e`, outside `bun run test` and `bun run check`

- **Status:** Accepted (owner, 2026-10-31)
- **Date:** 2026-10-31
- **Origin:** delivery plan `.specs/delivery/2026-10-31-get-started-baseline/plan.md` §4 (L1a, L5)
- **Supersedes:** none

## Context

The template has one test runner. `bun test` runs every package's tests through `bun run test`, needs no database
(PGlite) and no network, and `bun run check` chains it after lint, format and typecheck. `AGENTS.md` forbids `vp test`,
because the tests are `bun:test`. This delivery adds two needs:

- The admin's React components and hooks (forms, mutation hooks, page-state surfaces) need tests that render.
- Three journeys can only be proved by a real browser carrying the api's cookie to the admin across hosts: sign in
  with redirect, sign up to onboarding, and log out.

A fresh fork must pass `bun run check` without a browser binary, R2 or extra services (AC-51). Every test level
repeats its cost on every fix round of a layer.

## Decision

We will:

1. **Run component tests under `bun test`, in a DOM.** The DOM is registered by a preload in `apps/admin/bunfig.toml`
   (and in `apps/web` when it needs one), scoped to the app. Packages' tests stay DOM-free. They run inside
   `bun run test`, so inside `bun run check` and G2. The DOM library is free to decide in L1a.
2. **Keep a Playwright suite as `bun run test:e2e`, outside `bun run test` and outside `bun run check`.** It boots
   Postgres, migrations, seed and the three dev servers. Its files are named so `bun test` never discovers them: not
   `*.test.*`, not `*.spec.*`, or kept under a root that no `bun test` run reaches.
3. **Use each level only where no cheaper one proves the invariant**, cheapest first:

| Level | Runner, command | Used for | Runs in |
| --- | --- | --- | --- |
| static | `vp lint`, `vp check`, `tsc`; `bun test` reading files | import direction, types, vocabulary scan, contract shape | `bun run check` (G1) |
| unit | `bun test` | pure functions, schemas, key factories, retry policy, helpers | `bun run test` (G2) |
| integration | `bun test` on PGlite, `app.handle` with fakes | repositories, tenancy, cascades, api routes and problem bodies | `bun run test` (G2) |
| build | `bun test` running the app's build | table-free browser bundle, server entry | `bun run test` (G2) |
| component | `bun test` in a DOM | a component's or hook's behaviour: form errors, mutation invalidation, surfaces | `bun run test` (G2) |
| production driver | `bun test` on docker Postgres | what only Bun SQL shows | `bun run test:pg` (in `check`, skipped without `TEST_POSTGRES_URL`) |
| E2E | Playwright, `bun run test:e2e` | a real browser across web, admin and api: cookie crossing hosts, redirect hand-off, logout clearing the cookie | the layer that owns journeys (L5), and before the delivery merges into `main` |
| manual | `curl`, a live bucket | R2 CORS, a stat against R2, browser host quirks | L6, once per environment |

An E2E check must state which lower level misses what it proves, as L5's checks do. A behaviour that a component or
integration test proves does not get an E2E.

**Axis that decided it:** operating cost. Every level's cost repeats on each fix round, in the implementer and in the
reviewer. Component tests stay in the fast offline runner. The browser suite, which needs services and minutes, runs
only where a journey must be proved.

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| Vitest (`vp test`) for component tests | A second runner with its own config and mocks. `AGENTS.md` already rules `vp test` out, because the suite is `bun:test`. |
| Playwright component testing | It starts a browser for every component run, and lives outside `bun run test`, so component checks would leave G2. |
| E2E inside `bun run test` or `bun run check` | A fresh fork would need browser binaries, docker Postgres and three dev servers to pass the check (breaks AC-51). Every fix round would pay minutes. |
| A DOM preload at the repository root | Every package's tests would run in a DOM they do not need, and a server-side test could pass on browser globals. |
| No E2E at all | Nothing below a real browser proves the cookie set by the api's host reaching the admin's host (ADR-0004), nor the web-to-admin hand-off. |

## Consequences

- **Gains:**
  - `bun run check` stays offline and needs no browser, so a fresh fork passes it.
  - Component behaviour is proved in G2 on every layer.
  - E2E is kept to the few journeys only a browser proves.
- **Costs:**
  - Two new families of dev dependencies: a DOM library with Testing Library in the admin, and Playwright with its browser
    binaries at the root.
  - The E2E suite is not in any automatic gate. It runs only when the journeys' layer or the delivery merge runs it,
    and a regression between those points is caught late `(proposed)`.
  - The E2E setup (services, seed, three servers) is code to maintain.
  - A DOM in `bun test` is an emulation. Layout, real focus and real navigation are not proved there.
- **Verifiable invariants:**
  - `bun run test` runs no Playwright file. Static: a `bun test` lists the files `bun test` would discover in each
    workspace, and fails if any imports `@playwright/test`.
  - `bun run check` does not call `test:e2e`. Static: a test reads the root `package.json` `check` and `test` scripts.
  - The DOM is scoped to the apps. Static: only `apps/*/bunfig.toml` preloads a DOM; the root `bunfig.toml` does not.
  - Component tests run in G2. Component: one admin component test renders and passes inside `bun run test` with no
    `TEST_POSTGRES_URL` and no `CLOUDFLARE_*` (L1a C02).
  - Each E2E check names the lower level it beats. Manual, at plan review: every `E2E` check in a layer file carries the
    "Lower levels miss …" line.

## Open questions

- [GAP: whether `test:e2e` should later run in an automatic gate (a CI job, once `.github/` exists) instead of only at
  L5 and the delivery merge. — decides: devops-security, with qa-engineer]
