---
title: Schema First
kind: foundation
version: 1.0.5
aliases:
  - Schema-first
  - Schemas
tags:
  - architecture
  - schema
  - contract
description: "Which schemas a capability has, where each lives, which one is the source and how the others derive from it, what an input and an output may hold, how a value travels, how a schema in use changes and how each one is proved: the normative SCH-* rules, tool-agnostic."
origin: tc96-claude
local-changes: []
defines: SCH
---

# Schema First

## Contents

- [1. What schema-first decides](#1-what-schema-first-decides)
- [2. The kinds of schema](#2-the-kinds-of-schema)
- [3. Order: the contract first](#3-order-the-contract-first)
- [4. One source, everything derived](#4-one-source-everything-derived)
- [5. Input and output](#5-input-and-output)
- [6. The value and how it travels](#6-the-value-and-how-it-travels)
- [7. The contract's entry](#7-the-contracts-entry)
- [8. Drift between the contract and the table](#8-drift-between-the-contract-and-the-table)
- [9. Changing a schema in use](#9-changing-a-schema-in-use)
- [10. Proofs](#10-proofs)
- [11. Normative rules (`SCH-*`)](#11-normative-rules-sch-)
- [12. Antipatterns](#12-antipatterns)
- [13. Foundations](#13-foundations)
- [14. Versions](#14-versions)
- [References](#references)

This note decides **the schemas of a capability**: which kinds exist, where each one lives, which is the source and how the others derive from it, what an input and an output may hold, how a value travels, how a schema in use changes, and how each one is proved. It is the single source of truth for those decisions. Every other note and skill cites its `SCH-*` IDs and never restates them.

It names kinds and roles, not library calls. How each tool meets these rules is fixed where its rules live, citing the `SCH-*` rule each encodes:

| Tool | Fixes | Encodes |
|---|---|---|
| Zod (`ZOD-*`, the skill `zod`) | the schema language: objects, unknown keys, coercion, codecs, inference, errors | `SCH-03`, `SCH-04`, `SCH-06`, `SCH-08` |
| Drizzle-Zod (`DRZ-ZOD-*`, the skill `drizzle-zod`) | the table's generated schemas: generators, narrowing, refinement, PATCH | `SCH-04`, `SCH-06`, `SCH-07`, `SCH-08` |
| Elysia (`ELYSIA-TYPE-*`, the skill `elysia`) | the route's schemas: coercion by source, the response map by status, the validation error | `SCH-03`, `SCH-08` |

**What it does not repeat.** Each neighbor owns its rules, and this note cites them by ID:

| Question | Owner |
|---|---|
| the outcome of a call, the refusals, the idempotency key, the version, the three validations, the status of each outcome (`DF-*`, `DF-MONO-*`, `DF-BFF-*`) | [Data Flow](data-flow.md) |
| the path of each package and folder, who imports whom (`ARCH-*`) | [Feature Architecture](feature-architecture.md) |
| the method, the status code and the error body of a route (`HTTP-*`) | the skill `http-contract` |
| a form's fields, messages and steps | the skills `react-form`, `react-hook-form`, `tanstack-form` |

**Precedence.** On a value's outcome and its status, Data Flow wins. On the kind, the place, the source and the derivation of a schema, this note wins over the tool notes and over a project's docs. A project applies it and cites the IDs; it never restates a table of this note.

---

## 1. What schema-first decides

Every capability that sends or stores data answers the same five questions. Left unanswered, each feature answers them differently, and the copies drift:

1. **Which shape is the source?** The contract, for what a caller sends and sees; the table, for what a row holds. Every other schema derives from one of them (`SCH-04`).
2. **Where does each schema live?** By its kind (§ 2), never by convenience (`SCH-01`).
3. **What may cross?** An input is an allow-list of what this caller may set; an output, of what this caller may see (`SCH-06`, `SCH-07`).
4. **What is the value, and how does it travel?** The contract states the value; the transport schema coerces it (`SCH-08`).
5. **How is it kept honest?** Types derive from schemas (`SCH-03`), a drift test compares the contract with the table (`SCH-09`), and each rule has a test (`SCH-11`).

---

## 2. The kinds of schema

Ask in order; the first yes wins (`SCH-01`).

| # | The shape | Kind | Lives in | Derived from | Tool rules |
|---|---|---|---|---|---|
| 1 | what a caller of our API sends or sees: params, query, body, answer, refusal | contract | the capability's contract file (§ 7) | nothing: it is the source | Zod (`ZOD-*`), `zod` |
| 2 | how a contract value travels: a number in a path or a query string, a header | transport | the route, or the BFF's search validation | the contract's field, wrapped: `z.coerce.number().pipe(invoiceId)` | Elysia schema (`ELYSIA-TYPE`), the skill `elysia` |
| 3 | a table's row, insert or update | table | the table's file in persistence | the table, by the generator | Drizzle-Zod (`DRZ-ZOD-*`), the skill `drizzle-zod` |
| 4 | a form's fields and messages | form | the client feature's `forms/` | the contract: `.pick()`, then `.extend()` with the messages | the form skills (`react-form`, `react-hook-form`, `tanstack-form`) |
| 5 | a BFF server function's input (`{ id, body, idempotencyKey }`) | function input | `functions/<c>.functions.ts` | an object of contract values | `zod` |
| 6 | env vars, an external provider's answer, a webhook from outside | external | the app's env file, the provider's adapter | nothing: the outside world is the source | `zod` |

The paths of each row are [Feature Architecture](feature-architecture.md)'s (the units of [Feature Architecture Mental Model](feature-architecture-mental-model.md) § 2). A client of an API we do not own has no contract: what it parses is row 6.

---

## 3. Order: the contract first

The contract is written before the route, the server function, the table change and the screen that use it (`SCH-02`). Then, in any order: the table and its generated schemas (row 3), the route and its transport schemas (row 2), the form (row 4).

| Why first | Because |
|---|---|
| every other schema derives from it, or is compared with it | a derived schema written before its source has nothing to derive from |
| the spec is about callers, not rows | the contract states what a caller may do; a table states what a row can hold |
| it is the one file every side reviews | the browser, the BFF and the API change together when it changes (§ 9) |

---

## 4. One source, everything derived

A shape has **one** schema. Every other schema of the same shape derives from it (`SCH-04`), and every type derives from the schema that parses it (`SCH-03`).

| Derives | From | How |
|---|---|---|
| a type | the schema that parses the value | the output type; the input type only where a default, a coercion or a transform makes them differ |
| a field reused in another schema | the schema that declares it | `title: invoice.shape.title` |
| a form schema | the contract | `.pick()` the fields, `.extend()` with the messages |
| a transport schema | the contract's field | wrap with the coercion: `z.coerce.number().pipe(invoiceId)` |
| a table's insert, update and select schemas | the table | the generator, narrowed |
| the route's types, the typed client's types, a server function's input type | the route's schemas, the contract | inference; never a second declaration |

**The one exception.** The contract (row 1) is written by hand even when its fields mirror a table (row 3), because:

- the contract's entry cannot import the table (`SCH-05`);
- when a story changes a table, the contract is written before the table exists (`SCH-02`);
- a table says what a row can hold, not what a caller may send or see (`SCH-06`, `SCH-07`).

The drift test of § 8 takes the place of generation (`SCH-09`). Everywhere else, a hand-written copy of a table's columns is a defect (`DRZ-ZOD-01`).

---

## 5. Input and output

### Input: what this caller may set

- An allow-list: the fields this caller sets, and nothing else (`SCH-06`).
- Unknown keys are refused, not dropped, so a server-owned field sent by a caller is an error the caller sees.
- Server-owned fields stay out: the owner, the author, the tenant (added from the authenticated identity after parsing), the version, the timestamps the server stamps, the counters, and the state a workflow moves (`status`, `published`, `approved`, `deletedAt`). A field leaves this list only when the spec says this caller sets it.
- A change to a versioned resource carries `expectedVersion` (`DF-05`); the version itself is server-owned.
- A default belongs to a query (`page` = 1), never to a body field the server owns.

### Output: what this caller may see

- An allow-list: the fields this caller may see (`SCH-07`).
- A secret, a hash, an internal key or an internal version never enters it (`DF-13`).
- A versioned resource carries its `version` (`DF-04`).
- A write answers the canonical state it produced (`DF-14`).
- A list answers one envelope across the project; the shape is the skill `elysia`'s (`ELYSIA-TYPE-13`).

### Refusals

The refusals of a command are part of its contract (`DF-09`, `DF-MONO-02`). Their names, their classes and their statuses are Data Flow's ([README](data-flow.md) § 3, [monorepo.md](data-flow-monorepo.md) § 5); this note only places them in the contract file.

---

## 6. The value and how it travels

The contract states the **value**, never how it travels (`SCH-08`).

| The value | In the contract | On the transport |
|---|---|---|
| an id | `invoiceId`: a positive integer | a path param is a string: the route wraps it with a coercion |
| a date | an ISO date-time string on the wire; a codec when both sides want a date object | JSON has no dates: the contract's own string, or the codec |
| a page number | an integer with a default | a query string is text: the route or the search validation coerces it |
| the idempotency key | the shared `idempotencyKey` value | a header, validated with that value (`DF-06`) |
| a number in a body | a number | JSON carries numbers: never coerced (`ELYSIA-TYPE-04`) |

Coercion lives in the transport schema (row 2) or in the table's generator factory (`DRZ-ZOD-04`), never in the contract, and never by hand around the parse.

---

## 7. The contract's entry

The browser, the BFF and the API all load the contract, so its entry reaches **only** the schema library and other contract entries (`SCH-05`):

- the schema library's own import (`zod`, or the entry the project pins);
- the shell's contract, or another capability's contract entry.

Never the ORM, the table's generator, an app, persistence, the env, an SDK, the route framework's schema builder, or a helper that reaches one of them, not even as a type-only import. Where the entry lives and how it is exported is [Feature Architecture](feature-architecture.md)'s (`ARCH-12`); in a monorepo it is `packages/core/<c>/src/<c>.contract.ts`, exported as `./contract` ([monorepo.md](data-flow-monorepo.md) § 1).

Values several capabilities share (the problem shape, `version`, `idempotencyKey`) live once in the shell's contract. A shape the project already declares is reused, never declared a second time (`SCH-04`).

---

## 8. Drift between the contract and the table

Where a contract mirrors a table (§ 4, the one exception), a test proves they still agree (`SCH-09`). It lives in persistence, which may import both, and fails when:

| The test compares | Fails when |
|---|---|
| each contract output field with the table's select schema | a field is missing, has another type, or another nullability |
| each enum of the contract with the column's enum | a value was added on one side only |
| each contract input field with the table's insert schema | the contract accepts a value the column refuses |

A route whose schemas are the contract's has a drift test too: the route answers with a body the contract parses, for each declared status.

---

## 9. Changing a schema in use

**Add, never narrow** (`SCH-10`):

| Change | Allowed without asking |
|---|---|
| a new optional input field, a new output field, a new refusal, a new command | yes |
| a removal, a rename, a narrower rule, an optional field made required, a refusal removed | no: list each consumer (every file outside the contract that names the schema or its type) and get the person's yes first |

A breaking change to a contract is a breaking change of the API: the browser, the BFF and the API change in the same delivery.

---

## 10. Proofs

Every rule a schema states has a test on the schema, with a case it accepts and a case it refuses (`SCH-11`). No database or server is needed for these.

| Proof | Shows | Required |
|---|---|---|
| schema cases | each field's rule: the accepted and the refused value | always |
| type checks | each exported type is the schema's inferred type | always |
| entry check | the contract's entry reaches only the schema library (`SCH-05`) | for a contract |
| drift against the table | § 8 | when the table exists |
| drift against the route | § 8 | when the route exists |

A proof owed because its table or route does not exist yet is named in the report, with its file and assertions, so whoever builds that side writes it.

---

## 11. Normative rules (`SCH-*`)

A finding cites the ID, the file and the line. It does not paraphrase the rule.

| ID | Rule | Severity | Verification |
|---|---|---|---|
| `SCH-01` | Every schema **MUST** be of one kind of § 2 and live where that kind says. | high | review |
| `SCH-02` | A capability's contract **MUST** be written before the route, server function, table change or screen that uses it. | medium | review (commit order) |
| `SCH-03` | Every payload type **MUST** be derived from the schema that parses it, **NEVER** written by hand. | critical | typecheck |
| `SCH-04` | A shape **MUST** have one schema; every other schema of it derives (§ 4), **NEVER** a copy. The contract mirroring a table is the one exception, covered by `SCH-09`. | critical | review, scan |
| `SCH-05` | The contract's entry **MUST** reach only the schema library and other contract entries, not even a type-only import of anything else. | critical | lint (entry check) |
| `SCH-06` | An input schema **MUST** be an allow-list of what this caller may set and **MUST** refuse unknown keys; server-owned fields are added after parsing. | critical | test (server-owned field refused) |
| `SCH-07` | An output schema **MUST** be an allow-list of what this caller may see; **NEVER** a secret, a hash or an internal key. | critical | test (secret absent) |
| `SCH-08` | The contract **MUST** state the value, never how it travels; coercion lives in the transport schema or the generator factory, **NEVER** by hand around the parse. | high | review, test (string coerced) |
| `SCH-09` | Where a contract mirrors a table, a drift test **MUST** prove they agree on fields, types, nullability and enums. | high | integration test |
| `SCH-10` | A schema in use changes only by adding; a removal, rename or narrowing **MUST** list its consumers and get the person's yes first. | high | review |
| `SCH-11` | Every rule a schema states **MUST** have a test with an accepted and a refused case. | medium | test |

**Owned elsewhere, applied here.** `BFF-07` (the client's payload types, the case of `SCH-03` the BFF note proves by build), `DF-02` and `BFF-05` (the three validations, and which one counts), `DF-09` and `DF-MONO-02` (refusals declared in the contract), `DF-13` (nothing internal crosses), `ARCH-12` (the browser gets types or the contract entry's values).

**Encoded by the tools' rules.** Drizzle-Zod (the skill `drizzle-zod`): `DRZ-ZOD-01`, `DRZ-ZOD-03`, `DRZ-ZOD-04`. Zod (the skill `zod`): `ZOD-ARCH-01`, `ZOD-ARCH-02`, `ZOD-PARSE-03`, `ZOD-SCHEMA-01`. Elysia (the skill `elysia`): `ELYSIA-TYPE-01`, `ELYSIA-TYPE-04`. Each states how its tool meets the `SCH-*` rule it cites, never a second version of it; the other rules of those notes are the tool's own.

**IDs moved here.** `DF-MONO-01` is now `SCH-05`, same meaning. A finding may cite either until the projects update. `BFF-07` stays in the BFF note as the client's case of `SCH-03`.

---

## 12. Antipatterns

| Antipattern | Breaks | Instead |
|---|---|---|
| A `type Invoice = { … }` beside the schema that parses it | `SCH-03` | the schema's inferred type |
| The web app's form schema copied from the API's body schema | `SCH-04` | `.pick()` from the contract, `.extend()` with messages |
| A hand-written Zod object of a table's columns in persistence | `SCH-04` | the generator, `createInsertSchema` or `createSelectSchema` (`DRZ-ZOD-01`) |
| The contract exported as the table's select schema | `SCH-05` | the contract by hand; the drift test (`SCH-09`) |
| The contract importing the table "only for the type" | `SCH-05` | no import; the drift test compares them |
| A body that spreads the table's whole insert schema | `SCH-06` | an allow-list, `.pick()` of the generated schema (`DRZ-ZOD-03`); owner and status from the session and the service |
| A response with the password hash, because it was in the row | `SCH-07` | an output allow-list, `.omit()` of the generated schema (`DRZ-ZOD-03`) |
| `z.coerce.number()` in the contract's body | `SCH-08` | the contract's value; the route coerces its params |
| A field removed from the contract "because nobody uses it" | `SCH-10` | list the consumers; ask |
| A schema whose only test is the happy path | `SCH-11` | one refused case per rule |

---

## 13. Foundations

| Decision | Rules | Foundation | Taken from it |
|---|---|---|---|
| Parse at the edge, derive the type | `SCH-03` | King, *Parse, Don't Validate*, 2019 | a parser returns a type that cannot represent the invalid case |
| One source for each shape | `SCH-04` | Hunt and Thomas, *The Pragmatic Programmer*, 1999 (DRY) | every piece of knowledge has one authoritative representation |
| The contract before its implementations | `SCH-02` | Meyer, *Applying Design by Contract*, 1992 | the obligations of each side are written before either side is built |
| Allow-lists for input and output | `SCH-06`, `SCH-07` | OWASP API Security Top 10, 2023: API3 (Broken Object Property Level Authorization) | mass assignment and excessive data exposure come from schemas wider than the caller's rights |
| The value apart from its transport | `SCH-08` | Postel's robustness principle, RFC 9413 (2023) on its limits | accept only the declared form at each edge; a lenient contract hides drift |
| Add, never narrow | `SCH-10` | Fowler, *Tolerant Reader*, 2011; Semantic Versioning 2.0.0 | a consumer tolerates an addition; a removal is a major change |

---

## 14. Versions

The version is in the frontmatter of this note and follows semantic versioning, as [Data Flow](data-flow.md) § 15 does: a new or stricter rule is minor, a rule removed or its meaning changed is major (a new meaning gets a new ID), wording is patch. The history below says what a project must change. A project names the version it follows in its `ARCHITECTURE.md`.

### History

Each entry says what changed and what a project must change to follow it.

#### 1.0.5

Wording only. The Elysia rules (`ELYSIA-*`) now live in the skill `elysia`; the text names it instead of the Elysia notes and the skill `elysia-schema`.

##### What a project must change

Nothing in its rules. Replace any mention of `elysia-schema` or of the Elysia notes with the skill `elysia`. Update the line in `ARCHITECTURE.md` to "Schemas: tc96 Schema First 1.0.5".

#### 1.0.4

Wording only. The Drizzle-Zod rules (`DRZ-ZOD-*`) now live in the skill `drizzle-zod`; the text names it.

##### What a project must change

Nothing in its rules. Update the line in `ARCHITECTURE.md` to "Schemas: tc96 Schema First 1.0.4".

#### 1.0.3

Wording only. The Zod rules (`ZOD-*`) now live in the skill `zod`, which replaces `zod-write` and `zod-review`; the text names it.

##### What a project must change

Nothing in its rules. Replace any mention of `zod-write` or `zod-review` with `zod`. Update the line in `ARCHITECTURE.md` to "Schemas: tc96 Schema First 1.0.3".

#### 1.0.2 — 2026-12-19

The skills `schema-write` and `schema-review` are removed. § 13 "Skill contract" is removed (Foundations is now § 13, Versions § 14). The "Written by" column of § 2 is now "Tool rules": the tool guide and skill that apply to each kind.

##### What a project must change

Nothing in its rules. Replace any mention of `schema-write` or `schema-review` with this note and the tool guides of § 2. Update the line in `ARCHITECTURE.md` to "Schemas: tc96 Schema First 1.0.2".

#### 1.0.1 — 2026-12-19

Wording only. The tool notes that encode `SCH-*` are now the Zod guides (`ZOD-*`) and the Drizzle guides; the text points to them and lists the IDs each encodes. The antipattern fixes name `DRZ-ZOD-01` and `DRZ-ZOD-03`.

##### What a project must change

Nothing. Update the line in `ARCHITECTURE.md` to "Schemas: tc96 Schema First 1.0.1".

#### 1.0.0 — 2026-12-18

First version as a discipline of the plugin. It gathers the schema rules that were stated in several places.

##### Where each rule lived before

| Rule now | Was stated in |
|---|---|
| `SCH-01` (kinds and places) | the skill `contract`, `references/placement.md` § 3; [Feature Architecture Mental Model](feature-architecture-mental-model.md) § 2; the generic layout of `zod`'s `ZOD-ARCH-01` notes |
| `SCH-03` (types derived) | `BFF-07` (kept, as the client's case); `ELYSIA-TYPE-01`; `ZOD-ARCH-01`; `contract`'s `references/shape.md` § 5 |
| `SCH-04` (one source) | `ZOD-ARCH-01`; `DRZ-ZOD-01`; `contract`'s `references/placement.md` § 3 |
| `SCH-05` (contract entry) | `DF-MONO-01`; `contract`'s `references/placement.md` § 2 |
| `SCH-06`, `SCH-07` (allow-lists) | `DRZ-ZOD-03`; `contract`'s `references/shape.md` §§ 2-3 |
| `SCH-08` (value and transport) | `DRZ-ZOD-04`; `contract`'s `references/placement.md` § 3 row 2 and `shape.md` § 2 |
| `SCH-09` (drift test) | [Feature Architecture Mental Model](feature-architecture-mental-model.md) "Contract drift"; `contract`'s `references/proofs.md` |
| `SCH-10` (add, never narrow) | `contract`'s `references/shape.md` § 6 |

The skill `contract` is now `schema-write`; `schema-review` is new.

##### What a project must change

1. Add the line "Schemas: tc96 Schema First 1.0.0" to `ARCHITECTURE.md`.
2. Findings and plans cite `SCH-05` for `DF-MONO-01`; the old ID stays valid with the same meaning.
3. A project doc that restates where a schema lives or how it derives replaces the text with a link to this note §§ 2-4.

---

## References

- Fowler, M. (2011). *TolerantReader*. https://martinfowler.com/bliki/TolerantReader.html
- Hunt, A., & Thomas, D. (1999). *The Pragmatic Programmer*. Addison-Wesley.
- King, A. (2019). *Parse, Don't Validate*. https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/
- Meyer, B. (1992). Applying "Design by Contract". *IEEE Computer*, 25(10). https://doi.org/10.1109/2.161279
- OWASP. *API Security Top 10* (2023). https://owasp.org/API-Security/editions/2023/en/0x11-t10/
- RFC 9413 (2023). *Maintaining Robust Protocols*. https://www.rfc-editor.org/rfc/rfc9413
- Semantic Versioning 2.0.0. https://semver.org/
