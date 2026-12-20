---
title: Data Flow — Monorepo
kind: foundation
version: 1.0.1
aliases:
  - Data flow monorepo
tags:
  - data-flow
  - monorepo
  - contract
description: "The data flow of data-flow.md when the contract lives in a capability package and the service is an API app of the same monorepo: the contract in packages/core/<c>, the use-case, the atomic version check, the idempotency store, the API route and its refusal map, the client without a BFF, and the DF-MONO-* rules."
origin: tc96-claude
local-changes: []
defines: DF-MONO
docs:
  - https://www.rfc-editor.org/rfc/rfc9457
  - https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
---

# Data Flow — Monorepo

Extends [Data Flow](data-flow.md), which names the roles and decides behavior. This note fixes where the contract and the service live when both are in the monorepo: the contract in `packages/core/<c>`, the rules behind its ports, the store in `packages/infra/database`, and the API app that serves them. Where each unit lives is [Feature Architecture](feature-architecture.md)'s (`ARCH-*`); this note decides what flows through them. The client side is [bff.md](data-flow-bff.md) with a BFF, § 7 here without one. The examples use a capability `invoices`.

## Contents

- [1. Roles mapped to units](#1-roles-mapped-to-units)
- [2. The contract](#2-the-contract)
- [3. The use-case](#3-the-use-case)
- [4. The store: version and key](#4-the-store-version-and-key)
- [5. The API route and its refusal map](#5-the-api-route-and-its-refusal-map)
- [6. Foundations → here](#6-foundations--here)
- [7. A client without a BFF](#7-a-client-without-a-bff)
- [8. Normative rules (`DF-MONO-*`)](#8-normative-rules-df-mono-)

---

## 1. Roles mapped to units

| Role ([README](data-flow.md) § 2) | Unit | File |
|---|---|---|
| Contract | the capability's isomorphic entry, Zod only (`SCH-05`) | `packages/core/<c>/src/<c>.contract.ts`, exported as `./contract` |
| Service: rules | use-cases, rules and typed refusals behind ports | `packages/core/<c>/src/<c>.use-cases.ts`, `<c>.gateways.ts` |
| Service: persistence | tables, the store filling each port, the idempotency store | `packages/infra/database/src/<c>/` |
| Server boundary of the API | the route: validates with the contract, calls one use-case, maps each refusal to a status | `apps/api/src/features/<c>/<c>.routes.ts`, `<c>.refusals.ts` |

---

## 2. The contract

Written before any route, server function or screen (`SCH-02`). Every type downstream is inferred from it (`SCH-03`); what its entry may import is `SCH-05`.

```ts
// packages/core/invoices/src/invoices.contract.ts
import { z } from 'zod'

export const invoiceId = z.number().int().positive()

export const invoice = z.object({
  id: invoiceId,
  title: z.string().trim().min(1).max(120),
  status: z.enum(['draft', 'issued', 'paid', 'cancelled']),
  version: z.number().int().nonnegative(),
})

export const renameInvoiceBody = z.object({
  title: invoice.shape.title,
  expectedVersion: invoice.shape.version,
})

export type InvoiceId = z.infer<typeof invoiceId>
export type Invoice = z.infer<typeof invoice>
export type RenameInvoiceBody = z.infer<typeof renameInvoiceBody>

export type RenameInvoiceRefusal =
  | { refusal: 'forbidden'; reason: string }
  | { refusal: 'not_found' }
  | { refusal: 'conflict' }
```

```json
{ "exports": { ".": "./src/index.ts", "./contract": "./src/invoices.contract.ts", "./gateways": "./src/invoices.gateways.ts" } }
```

The refusals of each command are part of its contract (`DF-09`). A business refusal the command adds, such as `{ refusal: 'already_paid' }`, is declared here before the use-case returns it.

---

## 3. The use-case

Authorizes the session's user against the object, then hands the version and the key to the store, which checks both in the write's transaction. A business "no" is a returned refusal, never a thrown error or a status. The use-case receives its gateways from the composition root (`ARCH-APP-04`) and never sees a transaction: the gateway takes no `tx`.

```ts
// packages/core/invoices/src/invoices.use-cases.ts
export function createInvoicesUseCases({ invoices }: { invoices: InvoicesGateway }) {
  return {
    async renameInvoice(
      actor: Actor,
      command: { id: InvoiceId; body: RenameInvoiceBody; idempotencyKey: string },
    ): Promise<Result<Invoice, RenameInvoiceRefusal>> {
      const current = await invoices.findById(actor.organizationId, command.id)
      if (!current) return { ok: false, refusal: { refusal: 'not_found' } }
      if (!canEditInvoice(actor, current)) return { ok: false, refusal: { refusal: 'forbidden', reason: 'not-owner' } }
      const saved = await invoices.rename({ actorId: actor.userId, ...command })
      if (saved.ok) return { ok: true, value: saved.invoice }
      return { ok: false, refusal: { refusal: saved.failure } }
    },
  }
}
```

`saved.failure` is `conflict` or `idempotency-key-reused`, both declared in `RenameInvoiceRefusal`.


---

## 4. The store: version and key

### The version check is one statement

The write compares and increments in the same statement, so two writers cannot both pass a check made before (`DF-05`). Zero rows updated is a `conflict`.

```ts
// packages/infra/database/src/invoices/invoices.store.ts, inside rename's transaction
const [row] = await tx
  .update(invoices)
  .set({ title: body.title, version: sql`${invoices.version} + 1` })
  .where(and(eq(invoices.id, id), eq(invoices.version, body.expectedVersion)))
  .returning()
if (!row) return { ok: false, failure: 'conflict' }
```

### The key and the write in one transaction

The store's write opens one transaction, claims the key scoped to the actor with the payload hash, runs the version-checked write and stores its answer before committing (`DF-07`). The worked code is in the `mono-write` skill's examples, § 7.

| The store finds… | It does |
|---|---|
| no row for the key | inserts the key and the hash, runs the write, stores the answer, commits |
| the key, same payload hash | returns the stored answer without running the write |
| the key with a different payload hash | returns the failure `idempotency-key-reused` |

The payload hash compares the request, never identifies it: two identical requests with two keys are two intents. Because the key and the write commit together, a concurrent request with the same key waits on the key's row and then reads the stored answer; `request-in-progress` arises only where the key is committed before the write, which this design does not do.

---

## 5. The API route and its refusal map

Validates params, headers and body with the contract, calls one use-case, and declares every status it returns (`BFF-08`).

```ts
// apps/api/src/features/invoices/invoices.routes.ts
.post('/invoices/:id/rename', async ({ params, body, headers, actor, status }) => {
  const result = await renameInvoice(deps, actor, { id: params.id, body, idempotencyKey: headers['idempotency-key'] })
  return isInvoiceRefusal(result) ? invoicesRefusals.toProblem(result, status) : result
}, {
  params: z.object({ id: z.string().trim().min(1).pipe(z.coerce.number<string>()).pipe(invoiceId) }),
  headers: z.object({ 'idempotency-key': z.uuid() }),
  body: renameInvoiceBody,
  response: { 200: invoice, 403: problem, 404: problem, 409: problem, 422: problem },
})
```

One map per capability, in `<c>.refusals.ts`. Every refusal and failure of [README](data-flow.md) § 3 has one status and one `reason`; the body is RFC 9457 Problem Details and carries nothing internal (`DF-13`).

| Outcome | Status | `reason` in the problem body |
|---|---|---|
| `unauthenticated` | 401 | — |
| `forbidden` | 403 | the use-case's reason, such as `not-owner` |
| `not_found` | 404 | — |
| `conflict` | 409 | `version-conflict` |
| `unavailable`: key still running, where the key commits before the write | 409 | `request-in-progress` |
| domain refusal | 422 | the refusal's name, such as `already-paid` |
| `invalid`: input fails the contract, or the key is missing | 422 | the validator's default; no `reason` |
| `invalid`: key reused with another payload | 422 | `idempotency-key-reused` |
| `unavailable`: a dependency down or slow | 503 | — |
| `unexpected` | 500 | — |

The idempotency key travels as the bare UUID in an `idempotency-key` header, validated with `z.uuid()`.

---

## 6. Foundations → here

| README | Here |
|---|---|
| Refusals as a closed list (`DF-09`) | a union type per command in the contract |
| Version check (`DF-05`) | a compare-and-set `UPDATE … WHERE version = expected`; zero rows is `conflict` |
| Key applied once (`DF-07`) | the store's write, in one transaction with the key and its payload hash, scoped to the actor |
| Key still running is `unavailable` | 409 with `reason: request-in-progress`; the client throws it, never returns it as `'conflict'` |
| `invalid` | 422 from the route's validation, with no `reason` |
| Errors carry nothing internal (`DF-13`) | RFC 9457 body with `type`, `title`, `status`, `reason` |

**Departure.** The IETF draft defines the header's value as a Structured Fields String, sent in quotes. Here the value is the bare UUID, validated with `z.uuid()`, because every caller is this monorepo's own typed client. An API opened to third parties accepts the quoted form too.

---

## 7. A client without a BFF

When the browser calls the API directly through the typed client, the server boundary is the API route alone, and the client app has no `functions/` folder. The translation of § 3 of [bff.md](data-flow-bff.md) moves to `lib/`:

| BFF | Without a BFF |
|---|---|
| `functions/<c>.server.ts` translates each answer | `lib/<c>-api.ts` translates each answer, with the same encoding |
| the server forwards the session cookie | the browser sends the cookie; the typed client is created with credentials included |
| the API URL and secrets stay on the server | the API URL is public; no secret may reach the client |
| a loader on the server fills the cache | the loader runs in the browser on client navigation, and on the server only if the app renders there |

The rest of [bff.md](data-flow-bff.md) holds: query and mutation options in `lib/`, the key created at the submit, the optimistic rules (`DF-BFF-06` to `DF-BFF-08`).

---

## 8. Normative rules (`DF-MONO-*`)

| ID | Rule | Severity | Verification |
|---|---|---|---|
| `DF-MONO-01` | Moved to `SCH-05` ([Schema First](schema-first.md) § 7), same meaning. | — | — |
| `DF-MONO-02` | Every refusal a command can return **MUST** be declared in its contract before a use-case returns it. | high | typecheck |
| `DF-MONO-03` | The use-case **MUST** authorize the session's user against the object before it writes. | critical | unit test (refused case) |
| `DF-MONO-04` | The version check and the write **MUST** be one statement; a read followed by a write is not a check. | critical | integration test (two concurrent writes, one `conflict`) |
| `DF-MONO-05` | The idempotency key **MUST** be stored in the same transaction as the write, scoped to the actor. | critical | integration test (same key twice, one effect) |
| `DF-MONO-06` | Every refusal and failure **MUST** map to one status and one `reason` in `<c>.refusals.ts`. | high | integration test (each status) |
| `DF-MONO-07` | Without a BFF, each API answer is translated in `lib/<c>-api.ts`, with the encoding of [bff.md](data-flow-bff.md) § 3. | high | unit test |

**Owned elsewhere, applied here.** `SCH-01` to `SCH-11` (the contract's schemas, [Schema First](schema-first.md)), `BFF-07` (types inferred from the contract), `BFF-08` (the route declares its response map), `ARCH-*` (where each unit lives).
