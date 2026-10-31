---
layer: L2a.1
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L2a]
status: Approved
---

**Goal.** Fast lane, no behavior change (`SDD-PLAN-10`): `bun run test` stays green when every package tests at
once, because test-only Better Auth instances and the seed's tests hash passwords fast, while production keeps
Better Auth's scrypt. Defect reproduced: `packages/core/auth` takes 29.5 s for 15 tests, and C22, C23, the refused
leave, cookie domain, trusted origins and `@tc96/database` `seedUsers` (about 6 s) hit Bun's 5 s per-test default.

**Skills.** `tc96-backend:bun-test-build`, `tc96-core:test-diagnose`.

**Consumes.**
- `createAuth`, `createTestAuth` — `plans/L2a-auth-organization.md#provides`
- `seedUsers`, `SEED_PASSWORD` — `packages/infra/database/src/seeds/users.ts:7-16`

### Provides

- `createTestAuth(db, overrides?: Partial<AuthOptions>): Auth` from `@tc96/auth/testing` — signature unchanged; its
  instance hashes and verifies passwords with the test hasher below.
- `testPasswordHasher: { hash(password: string): Promise<string>; verify(data: { hash: string; password: string }): Promise<boolean> }`
  from `@tc96/auth/testing`, the shape of Better Auth's `emailAndPassword.password`.
- `seedUsers(db, count?, options?: { hashPassword?: (password: string) => Promise<string> })` — default is Better
  Auth's `hashPassword`; a test passes a fast one.
- `createAuth(db, AuthOptions)` — unchanged for every caller that passes no hasher.

### Must hold

- `createAuth` as the api's composition root calls it hashes and verifies with Better Auth's default scrypt — owner, 2026-10-31 (fast-lane brief); G3
- The test hasher is reachable only from `@tc96/auth/testing` and test files; neither `@tc96/auth`'s root nor `db:seed` (`seeds/run.ts`) uses it — owner, 2026-10-31
- The test hasher refuses a wrong password and never stores the plaintext — `packages/infra/database/test/seed.test.ts:30`; AC-19, AC-20 (refusals stay meaningful)
- `seedUsers` with no options writes a hash Better Auth's default verifier accepts, so a seeded user signs in — AC-50
- `packages/infra` imports nothing from `packages/core`: the seed takes the hasher as an argument — AGENTS.md Guardrails
- No existing assertion changes, no test is removed, no per-test timeout is raised — `SDD-PLAN-10`

### Free to decide

The fast hash function, how `createTestAuth` hands the hasher to Better Auth (an optional `AuthOptions` field or an
unexported builder), whether the api's test auth delegates to `@tc96/auth/testing`, fixtures.

### Checks

- **C218** (AC-51) `bun test` in `packages/core/auth` finishes under 10 s wall clock (from 29.5 s), and no test in it
  or in `@tc96/database`'s seed tests nears 5 s · `integration`
- **I59** (—) a sign-up through `createAuth` with no hasher stores a password Better Auth's default `verifyPassword`
  accepts for the right password and refuses for a wrong one; a hash stored through `createTestAuth` is refused by that
  default verifier · `integration`
- **I60** (AC-19) through `createTestAuth`, sign-in with the right password answers 200, with a wrong one 401; the
  stored password differs from the plaintext · `integration`
- **I61** (AC-50) default `seedUsers` writes a hash the default verifier accepts for `SEED_PASSWORD`; `seedUsers` with
  `testPasswordHasher.hash` writes users who sign in through `createTestAuth` · `unit`
- **I62** (AC-15, AC-19, AC-20, AC-21, AC-51) root `bun run test`, three runs in a row, every package green with no
  timeout: C21 to C24, I06, the refused leave, cookie domain, trusted origins and both seed suites pass unchanged · `integration`

### Surface, size, done

- **Surface:** `packages/core/auth/src/testing.ts`, `packages/core/auth/test/`, `packages/infra/database/src/seeds/`,
  `packages/infra/database/test/`; widened by the owner on 2026-10-31 after review: `packages/core/auth/src/auth.ts` and
  `packages/core/auth/src/builder.ts` (an internal builder that only `@tc96/auth/testing` can hand a hasher to) and `vite.config.ts` (ban `@tc96/*/testing` in
  `apps/*/src/**` and in packages' `src/**` outside `testing.ts`). The api's own `apps/api/test/test-auth.ts` is left to L3a and later api layers, which
  switch it to `createTestAuth` (owner, 2026-10-31: no Surface overlap with L3a)
- **Size:** about 100 lines with tests; backend auth and test family; G3 (password hashing path)
- **Done when:** the checks above green, and G1, G2 and G3 pass on this layer's pull request
