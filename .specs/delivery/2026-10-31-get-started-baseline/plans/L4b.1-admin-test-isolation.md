---
layer: L4b.1
delivery: 2026-10-31-get-started-baseline
owner: frontend-developer
status: Approved
---

# L4b.1 — admin tests do not tear down the shared DOM (fast lane)

**Goal.** `bun test` in `apps/admin` passes in any file order: no test file unregisters or re-registers the global DOM that
`apps/admin/test/dom.ts` preloads, so later component tests never see a `document` whose window is gone. No behavior change
(SDD-PLAN-10); approved by the owner on 2026-11-01 as a recommended fast lane.

**Skills.** `tc96-backend:bun-test-build`, `tc96-core:test-diagnose`

### Consumes

- `apps/admin/bunfig.toml` DOM preload — `plans/L1a-test-harness.md#provides`
- `apps/admin/test/auth.test.ts` as L4b merged it (`beforeAll(() => GlobalRegistrator.unregister())`, `afterAll(() => GlobalRegistrator.register())`)

### Provides

- `apps/admin/test/auth.test.ts` runs without touching the global DOM (it needs no browser globals, or it isolates what it needs
  without unregistering the shared registrator).

### Must hold

- No test file in `apps/admin/test` calls `GlobalRegistrator.unregister` or `register` (only `dom.ts` registers) — L1a, ADR-0008
- Every assertion of `auth.test.ts` (I29, C118) still holds; no test is removed or skipped — SDD-PLAN-10
- No timeout is raised

### Free to decide

How `auth.test.ts` avoids needing an unregistered DOM.

### Checks

- **I64** (—) `bun test` in `apps/admin` passes in the default order and with `auth.test.ts` forced first (for example
  `bun test test/auth.test.ts test/surfaces.test.tsx`), 0 fail both times · `unit`
- **I65** (—) a scan finds no `GlobalRegistrator.unregister` or `.register` call in `apps/admin/test` outside `dom.ts` · `unit`

### Surface and size

- **Surface:** `apps/admin/test/`
- **Size:** under 40 lines
- **Done when:** the checks above green, and G1 and G2 pass
