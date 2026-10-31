# 0006. A core package's `contract/query.ts` is its table-free runtime surface: write field rules, write schemas and pure helpers the browser runs

- **Status:** Accepted (owner, 2026-10-31)
- **Date:** 2026-10-31
- **Origin:** delivery plan `.specs/delivery/2026-10-31-get-started-baseline/plan.md` §6, gap Q11; ADR-0005 open question 1
- **Supersedes:** none

## Context

The `AGENTS.md` Guardrails split a core package's contract in two: `user.ts` (or the entity's name) holds the schemas
built on the table, `query.ts` the ones that need no table, and the admin's browser bundle value-imports only
`@tc96/<name>/contract/query`. `apps/admin/test/build.test.ts` fails when a Drizzle table marker (`PgTable`,
`drizzle:Name`, `generatedAlwaysAsIdentity`) reaches `.output/public`, and the `vite.config.ts` lint block forbids
`@tc96/database` and `./user` inside `packages/core/*/src/contract/query.ts`.

Two needs in this delivery break the rule as written:

- **Write schemas.** The admin's forms (React Hook Form resolvers) and its POST server functions' input validators
  need the write rules, but `createUserBody` and `updateUserBody` are built on the table
  (`userInsertSchema.pick(...).extend(userFieldRules)`), so neither may be value-imported by the admin.
- **Pure helpers.** The admin must decide in the browser what to offer before the api answers: the slug suggested
  from the workspace name, and whether the viewer may manage the workspace or a given member. If the admin writes
  those itself, the rule exists twice, and the copies drift from the api's.

The rule is stated for schemas only, so it says nothing about functions.

## Decision

We will make `src/contract/query.ts` the one table-free runtime surface of each core package. It holds:

1. **Read schemas**, as it does today: query strings and path ids.
2. **Write field rules and write schemas.** For each door the browser fills, the field rules live here as a plain
   object of Zod fields (`userFieldRules`, `workspaceFieldRules`, …). The table-free write schemas the admin needs are
   built from that object here (`userWriteInput = z.object(userFieldRules).strict()`, plus its `.partial()` and
   `.refine()` variant for a PATCH). The table-bound door schemas in `<entity>.ts` keep being built on the table, with
   the key set taken from the same object (`userInsertSchema.pick(pickOf(userFieldRules)).extend(userFieldRules)`).
   No second, hand-written field list exists.
3. **Pure helpers** the browser and the server both call: `suggestSlug(name)`, `canManageWorkspace(role)`,
   `canManageMember(actorRole, targetRole)`, and the role vocabulary they read (`workspaceRoles`). These are declared
   here as `as const` values, not read from a `pgEnum`. The core package's own repository and rules call the same
   functions, so the browser's answer and the api's answer come from one implementation.

The admin's forms and its POST server functions' `inputValidator` import the write schemas from
`@tc96/<name>/contract/query`. The api keeps validating with the table-bound door schema. The browser helper only
decides what the UI offers; the api's answer (403, 409, 422) stays the authority (`BFF-01`).

**Answer to Q11:** the table-free source of the admin's write schemas is the field-rules object in `contract/query.ts`,
from which both the table-free schema (browser, server function) and the table-bound schema (api, Better Auth hooks)
are built. We do not depend on whether TanStack Start's compiler strips a validator's imports from the client chunk,
since the form needs the schema in the browser anyway.

**The new rule, as it goes into `AGENTS.md` Guardrails:**

> `src/contract/query.ts` is a core package's table-free runtime surface: read schemas, write field rules and the
> write schemas built from them, and pure functions. It imports only `zod` and other packages' `contract/query`. It
> imports nothing from `@tc96/database`, `drizzle-orm`, its sibling contract files, `@tc96/env`,
> `@tc96/observability`, `bun` or `node:*`. A function there takes plain values and returns plain values, with no
> `db`, no I/O and no clock or env read. The core package calls these same functions on the server. A table-bound
> schema in `<entity>.ts` takes its fields from the rules object in `query.ts`.

**Axis that decided it:** boundary. What may reach the browser is set by what a file imports, and one file per
package already carries that boundary, along with a lint override and a build test. Moving rules and helpers into it
keeps one source per rule on both sides of the boundary.

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| Rely on TanStack Start's compiler to keep a validator's table-bound import out of the client chunk | It covers the server function only. The React Hook Form resolver runs in the browser and needs the schema there, so the table would still reach the bundle. A compiler detail would also become the guard of a security boundary. |
| A third contract file (`contract/client.ts` or `contract/rules.ts`) next to `query.ts` | It adds a second runtime entry per package, with its own `exports` key, lint override and admin allowlist, while `query.ts` already carries the boundary. The cost is that `query.ts`'s name no longer describes all it holds (see Costs). |
| Hand-written Zod schemas in the admin, mirroring the api's | Two field lists and two rule sets drift. This breaks the Guardrail "no hand-written field list". |
| Helpers written in the admin (`features/*/utils`) | The api and the browser would decide role and slug rules with two implementations, and a change to one would not fail a test on the other. |
| Value-import the full contract and drop the build test | It carries the table into `.output/public`, which the template forbids. |

## Consequences

- **Gains:**
  - The browser and the api validate with rules from one object, and decide roles and slugs with one function.
  - The table stays out of the browser bundle, under the build test that already exists.
  - The admin needs no copy of any domain rule.
- **Costs:**
  - `query.ts` now holds write rules and functions. Its name describes only part of what it holds `(proposed)`.
  - Every core package that has a browser-filled door splits its field rules out of `<entity>.ts`. `@tc96/users`
    moves `userFieldRules` (a refactor of existing code, with no behaviour change).
  - A browser helper cannot read a `pgEnum`'s `enumValues`. A vocabulary it needs (roles, and record types if a
    helper ever needs them) is declared as `as const` in `query.ts`. Where a table also declares it, a test pins the
    two lists equal.
  - The lint override and the admin's allowlist must cover every core package by glob, not just `@tc96/users` as
    today.
  - Test cost: static (lint), unit (helpers, schema parity) and the existing build test. No E2E.
- **Verifiable invariants:**
  - `packages/core/*/src/contract/query.ts` imports only `zod` and other `@tc96/*/contract/query` modules. Static: the
    `vite.config.ts` override for that glob forbids `@tc96/database`, `@tc96/database/**`, `drizzle-orm`, `./*` (sibling
    contract files), `@tc96/env`, `@tc96/observability`, `bun` and `node:*`. A planted import of each fails
    `bun run lint`.
  - The admin value-imports, from any core package, only `contract/query`. Static: the `apps/admin/**` override bans
    every core package's root and `contract` (type imports allowed), not only `@tc96/users`. A planted value import of
    `@tc96/workspaces/contract` fails `bun run lint`.
  - No table reaches the browser. Build check: `apps/admin/test/build.test.ts`, unchanged. Its markers are Drizzle's,
    so it covers every table.
  - The table-free write schema and the table-bound door schema agree. Unit, in each core package: their key sets are
    equal, and a fixture list of valid and invalid bodies gets the same verdict from both.
  - A role list declared in `query.ts` equals the one a table declares, where both exist. Unit.
  - The helpers are pure and are the ones the server uses. Unit: `suggestSlug`, `canManageWorkspace` and
    `canManageMember` over their cases. Integration: the core repository's refusal for a non-manager comes from
    calling `canManageMember` (PGlite test of the denial), and the api answers 403 to the same request by `curl`
    (`BFF-01`).

## Migration

1. `@tc96/users`: move `userFieldRules` into `contract/query.ts`, build `user.ts` from it, and add the parity test.
2. `vite.config.ts`: widen the `contract/query.ts` override and the `apps/admin/**` override from `@tc96/users` to
   every core package.
3. `@tc96/workspaces` (L1c, L2b): slug rules, `workspaceRoles`, `suggestSlug`, `canManageWorkspace` and
   `canManageMember` are born in `contract/query.ts`.
4. The admin (L4b on): forms and POST validators import from `contract/query`.
5. `AGENTS.md` Guardrails: replace the `query.ts` sentence with the rule above.

## Open questions

- [GAP: whether oxlint's `no-restricted-imports` accepts a negated group (ban `@tc96/*/contract`, allow
  `@tc96/*/contract/query`) or needs every core package listed by name in the admin override. Not verified here. —
  decides: backend-developer in L1a, by a planted-import check]
