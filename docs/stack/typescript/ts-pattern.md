---
title: ts-pattern
kind: guide
description: "What ts-pattern is, what it owns in a project, which version this guide targets, how it is set up from the catalog, where its API is, and the TSP-* rules for consuming a closed union (a Result, a command's refusals, a tagged value) with match().exhaustive(). Read before branching on a Result or a refusal, replacing a switch on a tagged union, or reaching for .otherwise()."
version: 1.0.0
origin: tc96-claude
local-changes: []
defines: [TSP]
rules: [DF, SCH]
aliases:
  - pattern matching
  - match
  - exhaustive
  - P.select
docs: https://github.com/gvergnaud/ts-pattern
mcp: none
---

# ts-pattern

## Contents

1. Definition
2. Responsibility
3. Version line
4. Setup
5. Where to look up the API
6. What this guide keeps
7. Rules (`TSP-*`)
8. The pattern: a Result and its refusals
9. Sources

## 1. Definition

ts-pattern is a pattern matching library for TypeScript. `match(value)`
starts an expression, each `.with(pattern, handler)` adds a branch, and
`.exhaustive()` ends it with a type error when a member of the input's union
has no branch. `P` holds the wildcards and selectors (`P.select()`,
`P.string`, `P.union`). It ships about 2 kB and has no dependencies.

## 2. Responsibility

What ts-pattern owns in a project:

- Branching on a closed union with a compile-time check that every member has
  a branch.
- Reading a nested field of the matched member (`P.select()`).

What ts-pattern does not own:

- The shape of an outcome: value, refusal or failure is `DF-08`, and the
  `Result` type lives in the shell (`ARCH-13`).
- Checking a value from outside the process: its schema does that
  ([Schema First](../../foundations/schema-first.md)).
- A branch on one boolean or one member: an `if` is enough.

## 3. Version line

Written for ts-pattern 5 (checked on 5.9.2 with TypeScript 7.1.2 and Bun
1.5.0, 2026-12-20). `.exhaustive()` reports the first unhandled member as
`NonExhaustiveError<…>` in the type error.

## 4. Setup

A monorepo declares the version once in the root catalog (`BUN-PKG-06`):

```json
{
  "workspaces": {
    "packages": ["apps/*", "packages/*", "packages/core/*", "packages/infra/*"],
    "catalog": { "ts-pattern": "5.9.2" }
  }
}
```

Each workspace that matches takes it as a runtime dependency:

```json
{ "dependencies": { "ts-pattern": "catalog:" } }
```

A single app runs `bun add --exact ts-pattern`. No `tsconfig.json` option
beyond the project's `REQUIREMENTS.md` is needed.

## 5. Where to look up the API

- The README is the reference: [github.com/gvergnaud/ts-pattern](https://github.com/gvergnaud/ts-pattern).
- ts-pattern has no MCP server configured in this plugin (`mcp: none`).

## 6. What this guide keeps

No skill applies ts-pattern, so its rules stay here (`KNOW-14`). Each rule
carries its kind: **[decision]** the project picks one valid option;
**[trap]** a failure that is silent or shows only with real data.

## 7. Rules (`TSP-*`)

- **`TSP-01`** [decision] A closed union (a `Result`, the refusals of a
  command, a tagged value) is consumed with `match(value)` ending in
  `.exhaustive()`. This is how a screen meets `DF-09`: one branch per
  refusal, checked by the type checker.
- **`TSP-02`** [trap] `.otherwise()` and `.run()` never end a match on a
  closed union; `.otherwise()` is for open inputs (a `string`, a `number`).
  Why: when a member is added to the union, `.otherwise()` still compiles
  and sends the new member to the fallback without a word, where
  `.exhaustive()` fails the type check.
- **`TSP-03`** [trap] A value that crossed a boundary (an HTTP body, JSON,
  storage, a message) is parsed by its schema before it reaches `match`.
  Why: `.exhaustive()` checks types, not values; a member the code does not
  know throws `Pattern matching error: no pattern matches value` at runtime.
- **`TSP-04`** [decision] A handler that needs one nested field takes it
  with `P.select()` in the pattern, not by reading the path again inside the
  handler. Two fields: named selections, `P.select('name')`.

## 8. The pattern: a Result and its refusals

The outcome is the shell's `Result`, with the command's refusals as a nested
tagged union ([Data Flow, monorepo](../../foundations/data-flow-monorepo.md)).
One `.with` per refusal, `P.select()` for the field a branch shows, and
`.exhaustive()` at the end:

```ts
import type { Result } from '@acme/shell'
import { match, P } from 'ts-pattern'

type RenameInvoiceRefusal =
  | { refusal: 'not_found' }
  | { refusal: 'forbidden'; reason: 'not-owner' | 'locked' }
  | { refusal: 'conflict' }

export function renameMessage(outcome: Result<Invoice, RenameInvoiceRefusal>): string {
  return match(outcome)
    .with({ ok: true, value: P.select() }, (invoice) => `Renamed to ${invoice.title}.`)
    .with({ ok: false, refusal: { refusal: 'not_found' } }, () => 'This invoice no longer exists.')
    .with({ ok: false, refusal: { refusal: 'forbidden', reason: P.select() } }, (reason) =>
      reason === 'locked' ? 'This invoice is locked.' : 'Only the owner can rename it.',
    )
    .with({ ok: false, refusal: { refusal: 'conflict' } }, () => 'Someone changed it. Reload and try again.')
    .exhaustive()
}
```

Adding `{ refusal: 'archived' }` to `RenameInvoiceRefusal` fails the type
check of this function until it has a branch. A failure is not a member of
the union: it is thrown (`DF-08`), so no branch handles it here.

## 9. Sources

- [ts-pattern README](https://github.com/gvergnaud/ts-pattern): `match`,
  `.with`, `.exhaustive`, `.otherwise`, `P.select`.
- Checked on 2026-12-20 with ts-pattern 5.9.2, TypeScript 7.1.2 and Bun
  1.5.0: the example of § 8 type checks; a union with one more member fails
  with `NonExhaustiveError<…>`; the same union ended by `.otherwise()`
  compiles; an unknown value from `JSON.parse` throws at runtime.
