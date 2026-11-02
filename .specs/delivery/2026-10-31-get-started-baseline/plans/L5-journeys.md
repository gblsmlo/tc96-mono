---
layer: L5
delivery: 2026-10-31-get-started-baseline
owner: qa-engineer
depends: [L4a, L4b, L4c, L4d, L4e, L4f, L4g, L4h, L4i, L4j]
status: Approved
---

**Goal.** The journeys only a real browser across three apps can prove pass, the seeded baseline is proved to
populate every domain, and the E2E suite stays out of `bun run test` and `bun run check`.

**Skills.** `tc96-e2e:playwright-build`, `tc96-core:test-design`, `tc96-backend:bun-test-build`

**Consumes.**
- web pages and redirect rule — `plans/L4a-web-auth.md#provides`
- admin guards, logout, onboarding — `plans/L4b-admin-foundation.md#provides`, `plans/L4c-admin-shell-onboarding.md#provides`
- api, `createCaller` — `plans/L3a-api-conventions.md#provides`; seeds — each L2 layer's **Provides**

### Provides

- An E2E suite, `bun run test:e2e`, that boots Postgres, migrations, seed and the three dev servers on the local
  default hosts (`localhost`, each on its port, `AUTH_COOKIE_DOMAIN` empty); its files are never discovered by `bun test`.

### Must hold

- One journey proves the cookie set by the api's host reaches the admin's host — ADR-0004 invariants
- E2E holds only what a cheaper level cannot catch, and each E2E check says what it beats — ADR-0008 Decision 3
- `test:e2e` runs outside `bun run test` and `bun run check` — ADR-0008 Decision 2, AC-51
- The opt-in `*.localhost` hosts are tried once and the result reported, not gated (gap Q16) — ADR-0004 open question

### Free to decide

Fixtures, selectors, file naming that keeps `bun test` away, how servers are started and awaited.

### Checks

- **C161** (AC-01, AC-02) a visitor opens `<admin>/<slug>/tasks`, lands on `<web>/login?redirect=…`, signs in as the seeded owner, and lands on that tasks page signed in. Lower levels miss the browser carrying the api's cookie to the admin's port · `E2E`
- **C162** (AC-04, AC-06, AC-08) a new visitor signs up on the web, lands on `/onboarding`, creates "Estúdio Teste", and lands on `/estudio-teste`. Lower levels miss the hand-off from web session to admin guard · `E2E`
- **C163** (AC-05) a signed-in user logs out and lands on the web login; reopening an admin page sends them back to login. Lower levels miss the cookie actually cleared in the browser · `E2E`
- **C164** (AC-50) after the seed on PGlite, the seeded owner signs in through `createCaller`, `current` is `ready`, and tasks, agenda, notes, documents, tags, links and saved views each list at least one row · `integration`
- **I54** (—) no file `bun test` would discover in any workspace imports `@playwright/test` · `static`
- **I55** (—) the root `test` and `check` scripts do not call `test:e2e` · `static`

### Surface, size, done

- **Surface:** `e2e/` (or the folder the skill picks), root `package.json` scripts, root `test/`, `apps/api/test`, and
  `packages/infra/database/src/seeds/` and its tests, to make the seed run once on an empty database (the users seed writes
  explicit ids and must advance the identity sequence) (owner, 2026-11-02, L5 gap); and the `reminderOffsetsMinutes` column in
  `packages/infra/database/src/schemas/tasks.ts` with a test, so the Bun SQL driver's `Int32Array` reads back as `number[]`
  (owner, 2026-11-02, second L5 gap); `.gitignore` (`test-results`) and the `test:pg` script of
  `packages/infra/database/package.json` (owner, 2026-11-02, after the L5 review)
- **Size:** about 240 lines; qa family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
