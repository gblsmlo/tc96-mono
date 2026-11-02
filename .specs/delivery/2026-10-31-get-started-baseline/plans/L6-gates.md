---
layer: L6
delivery: 2026-10-31-get-started-baseline
owner: qa-engineer
depends: [L5, L6.1, L6.2, L6.3, L6.4, L6.5]
status: Approved
---

**Goal.** The owner can approve the delivery. The security review is done, and a fresh fork runs and passes its
check without storage. R2 works when configured, and the manual invariants are reported.

**Skills.** `tc96-core:test-review`, `tc96-core:http-review`, `tc96-e2e:playwright-review`

**Consumes.**
- every layer's checks; the E2E suite — `plans/L5-journeys.md#provides`
- env and storage wiring — `plans/L3a-api-conventions.md#provides`, `plans/L2g-storage-client.md#provides`
- the hardened api and admin — `plans/L6.1-api-hardening.md#provides`, `plans/L6.2-admin-hardening.md#provides`

### Provides

- A delivery report with three parts. The G3 review outcome. The manual checks below with their output. The
  `curl` evidence ADR-0001 and ADR-0004 ask for:
  - a foreign id answering 404;
  - `POST /api/auth/organization/update` with an owner's cookie and a new slug answering 404;
  - `Set-Cookie` with and without `AUTH_COOKIE_DOMAIN`;
  - a CORS preflight from the web and one from another origin.
- README setup for a fresh fork: env files (web included), database, migrations, seed, dev, `test:e2e`, and the
  optional R2 steps.

### Must hold

- G3 by devops-security over L2a, L2b, L2d, L2g, L2h, L3a, L3b, L3e, L3g, L4a, L4b, L6.1 and L6.2. It covers the closed
  plugin surface (gap Q24) and the overwrite after confirm (gap Q19, bounded in L6.1). It also confirms that the admin
  and the api agree on `x-tc96-client-ip`, `x-tc96-proxy-secret` and `AUTH_PROXY_SECRET` — `risk: security` in
  `contract.md`, ADR-0001 §7, ADR-0003; owner, 2026-11-02
- G1 and G2 are not held here: each layer held them — SDD-PLAN-06
- No CI workflow is added; the gate is local — PRD Out of Scope (`.github` workflows), ADR-0008 open question
- The bucket's CORS allows `PUT` from the admin origin only — ADR-0003 Decision (where it lives: gap Q14)
- The `curl` evidence above is taken against a running api and admin, and attached to the report — ADR-0001, ADR-0004
- The README lets a fresh fork reach C165 and C166 with nothing else — AC-50, AC-51
- Moved out of this layer as code (owner, 2026-11-02):
  - G3 of L3e (stored content type, ids above int4, JSON-only documents POST routes), deny-by-default ordering,
    Better Auth rate limit by forwarded address, quota escape (expiry, cap, sweep, overwrite bound), the Better Auth
    error-shape exception → `plans/L6.1-api-hardening.md`
  - admin auth proxy hardening (G3 of L4b), the L4h/L4j admin follow-ups, the L4i saved-view tag fix,
    `apps/admin/README.md` → `plans/L6.2-admin-hardening.md`
  - I63, `seeds/workspaces.ts` hasher, the testing-import ban and its boundary test, the `test:pg` identity-sequence
    assertion, a faster `createTestDb`, measuring C219 → `plans/L6.3-test-infrastructure.md`
  - the `packages/ui` lint override, the hand-added theme lines in `globals.css`, the reinstall of the kept `@tc96/ui`
    components (hand-kept when the registry no longer ships them), and the chat and composer comparison →
    `plans/L6.4-design-system-reconciliation.md`

- Report, not fix: each prefixed api module registers its own copy of the Better Auth route (`/agenda/api/auth/*`, …);
  without a session they answer 401 and never reach Better Auth — L6.1 G3, low, pre-existing (owner, 2026-11-02)

- Report, not fix (L6.2 G3, low, not exploitable — owner, 2026-11-02): the guard accepts paths that normalise to `//host`
  (`/.//evil.test`, `/\t/evil.test`) though the web keeps them on the admin origin; the proxy relays `//` and `%25`-encoded
  separators though the upstream stays on `/api/auth/`; the server-only fence in `server-only.test.ts` is file-level

- Report: during the L6.2 delivery gate, with two other layers' suites running, `@tc96/database` `tenancy.test.ts`
  "seedWorkspaces writes two workspaces…" timed out once (6.1 s); the rerun passed. I63 holds with one parallel suite;
  measure once more in the final `run-gates --all` (owner, 2026-11-02)

- L6.4 follow-ups (owner, 2026-11-02): run I86 (registry reinstall leaves `git diff` empty) by hand and report it; `--animate-caret-blink`
  and `@keyframes caret-blink` were dropped (unused today); `packages/ui/HAND-KEPT.md:3` names `test/hand-kept.test.ts`, the file is
  `test/reconciliation.test.ts`; the format ignore `packages/ui/src/*.tsx` also skips hand-kept `composer.tsx`; `lib/composer-editor.ts`
  is hand-kept yet has `no-unused-vars` off

- README: one R2 bucket per environment — the documents reconcile deletes any `org/<id>/<id>` object this database has no row for
  (ADR-0013, owner, 2026-11-02)

### Free to decide

Report format, the timing method for the README run (it also measures OBJ-1).

### Checks

- **C165** (AC-51) on a fresh clone with no `CLOUDFLARE_*` set and `docker compose up -d db`, `bun run check` passes · `manual`
- **C166** (AC-50) a fresh clone following only the README starts api, admin and web, and the seeded user signs in to the seeded workspace with records in every domain · `manual`
- **C167** (AC-54, AC-32, AC-63) with the four R2 variables set, a file uploaded on a task becomes available and downloads with the same bytes under `org/<id>/`; once L3g ships, removing it deletes the object from the bucket · `manual`
- **I42** (—) `curl -i -X OPTIONS` on a presigned URL answers the CORS headers for `Origin: <admin>` with `PUT`, and none for another origin · `manual`
- **I56** (—) `stat` on a real R2 object returns its byte size and on a missing key returns `null` (gap Q20) · `manual`

### Surface, size, done

- **Surface:** `README.md`, the delivery report
- **Size:** about 60 lines; qa family
- **Done when:** the checks above green, and G1, G2 and G3 pass on this layer's pull request
