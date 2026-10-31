---
layer: L2a.2
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L2a.1]
status: Approved
---

**Goal.** Fast lane, no behavior change (`SDD-PLAN-10`): `bun run test` stays green while another layer's tests run,
because no test outside the deliberate scrypt proofs seeds users through Better Auth's scrypt. Defect reproduced:
`packages/core/users/test/seed.test.ts` ("the users seed > writes only users that pass createUserBody unchanged")
calls `seedUsers(db, 10)` with the default hasher and takes about 6.4 s under load, past Bun's 5 s per-test default.

**Skills.** `tc96-backend:bun-test-build`, `tc96-core:test-diagnose`.

**Consumes.**
- `seedUsers(db, count?, { hashPassword? })`, `testPasswordHasher` — `plans/L2a.1-fast-test-auth.md#provides`
- `createUserBody` — `packages/core/users/src/contract/` (exists)

### Provides

None. No seam changes: `seedUsers`, `testPasswordHasher` and `createTestAuth` keep the shapes L2a.1 provides.

### Must hold

- The users seed test still writes 10 users and holds every row to `createUserBody` unchanged; no assertion changes, no test is removed, no per-test timeout is raised — `SDD-PLAN-10`; owner, 2026-10-31 (fast-lane brief)
- `@tc96/users` takes no dependency on `@tc96/auth`, which already depends on it (`packages/core/auth/package.json:16`): the users test hands `seedUsers` a fast hasher through its `hashPassword` argument — AGENTS.md Guardrails (dependency direction)
- The tests that prove production keeps scrypt stay on the default hasher: `packages/core/auth/test/password-hashing.test.ts:27` and `packages/core/auth/test/seed.test.ts:25-29` — I59, I61 (L2a.1); AC-50
- No source file outside `test/` changes; `db:seed` and `createAuth` keep Better Auth's scrypt — owner, 2026-10-31

### Free to decide

The fast hash the users test passes (a local one as in `packages/infra/database/test/seed.test.ts:11`, or one shared
from a `test/` helper), fixtures.

### Checks

- **C219** (AC-51) `bun test` in `packages/core/users` finishes under 12 s wall clock, and "the users seed > writes only
  users that pass createUserBody unchanged" under 3 s (relaxed by the owner on 2026-10-31: `createTestDb` alone takes
  about 2.2 s to boot PGlite and migrate; making it faster is noted for L6; measured on an idle machine at L6, since at load 13–17 PGlite boot alone took
  4.9–12 s while the seeding took 26–90 ms), still asserting 10 rows that each pass `createUserBody`
  unchanged · `integration`
- **I63** (AC-50, AC-51) root `bun run test`, three runs in a row, each while another layer's test suite runs at the
  same time: every package green, no test times out, and the users and both auth seed suites pass unchanged · `integration`

### Surface, size, done

- **Surface:** `packages/core/users/test/`. A grep of `packages/*/test` and `apps/*/test` for `seedUsers(` and
  `signUpEmail` finds no other test seeding or signing up through scrypt outside the deliberate proofs above:
  `packages/infra/database/test/` and `packages/core/auth/test/` already pass the fast hasher or use `createTestAuth`.
  Left out: `apps/api/test/`, where `test-auth.ts:8-14` builds `createAuth` with scrypt and `caller.ts:42`,
  `auth.test.ts:32`, `users.test.ts:28` and `conventions.test.ts:23` sign up through it, while L3b runs there;
  follow-up for later api layers, which switch it to `@tc96/auth/testing` `createTestAuth`
- **Size:** about 10 lines, tests only; backend test family
- **Done when:** the checks above green, and G1 and G2 pass on this layer's pull request
