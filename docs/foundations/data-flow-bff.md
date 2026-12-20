---
title: Data Flow — BFF
kind: foundation
version: 1.0.1
aliases:
  - Data flow BFF
tags:
  - data-flow
  - backend-for-frontend
  - tanstack
description: "The data flow of data-flow.md when the client app's own server is the browser's only door to the API: TanStack Start server functions, TanStack Query and Zod, the encoding of each outcome, what runs on the server, the client or both, the read and write flows in code, and the DF-BFF-* rules."
origin: tc96-claude
local-changes: []
defines: DF-BFF
docs:
  - https://tanstack.com/start/latest/docs/framework/react/guide/server-functions
  - https://tanstack.com/query/latest/docs/reference/QueryClient
  - https://tanstack.com/query/latest/docs/framework/react/reference/useMutation
  - https://samnewman.io/patterns/architectural/bff/
---

# Data Flow — BFF

Extends [Data Flow](data-flow.md), which names the roles and decides behavior. This note fixes the tools for a client app that is also its own BFF: TanStack Start (router and server functions), TanStack Query (cache and mutations), Zod (the contract) and a typed client to the API. It holds for a single app and for a monorepo; where the contract and the API live is [monorepo.md](data-flow-monorepo.md)'s, or the project's `ARCHITECTURE.md` in a single app. The examples use a capability `invoices`.

Who owns rule, shape and journey across this boundary is Fronteira do BFF (`BFF-*`). The files of a feature are the skill `feature-scaffold`'s.

## Contents

- [1. Roles mapped to tools](#1-roles-mapped-to-tools)
- [2. Foundations → here](#2-foundations--here)
- [3. The outcome, encoded](#3-the-outcome-encoded)
- [4. Server, client or both](#4-server-client-or-both)
- [5. Three validations](#5-three-validations)
- [6. Read flow](#6-read-flow)
- [7. Write flow](#7-write-flow)
- [8. Normative rules (`DF-BFF-*`)](#8-normative-rules-df-bff-)
- [9. Invalidation](#9-invalidation)

---

## 1. Roles mapped to tools

| Role ([README](data-flow.md) § 2) | Tool | File |
|---|---|---|
| Route | TanStack Router route file: `validateSearch`, `loader`, `errorComponent` | `routes/…/<c>/index.tsx`, `$id.tsx` |
| Feature | route page with `useSuspenseQuery`, a page per state, components with `useMutation` | `features/<c>/route/`, `pages/`, `components/`, `forms/` |
| Application action | TanStack Query `queryOptions` and `mutationOptions` | `features/<c>/lib/<c>-queries.ts`, `<c>-mutations.ts` |
| Server boundary | TanStack Start `createServerFn` + `.validator(<contract schema>)`, then the typed API client | `features/<c>/functions/<c>.functions.ts` → `<c>.server.ts` |
| Service | the API, behind the typed client | [monorepo.md](data-flow-monorepo.md), or the project's API |

The server boundary of [README](data-flow.md) has two halves here: the server function is the door the browser calls, and the API re-validates and decides. Both parse with the same contract (`BFF-05`).

---

## 2. Foundations → here

Where this note encodes a behavior of the README differently. The behavior does not change.

| README | Here |
|---|---|
| Outcome: value, refusal, failure (`DF-08`) | value: the API's answer; refusal: `Forbidden`, `'not-found'`, `'conflict'` or a domain literal; failure: a thrown `Error` (§ 3) |
| `unauthenticated` | never reaches a screen: the private layout's guard redirects to sign-in |
| `invalid` | a 422 from the API is thrown: the server function already parsed with the same contract, so it is drift |
| `unavailable` | a timeout, a 5xx or a key still running is thrown; the query client is the one retrying layer, for reads only |
| Key created once per intent (`DF-06`) | created at the submit, in the mutation's variables; a retry of the same mutation reuses its variables, so it reuses the key; a new submit is a new intent |
| Retry with the same key (`DF-12`) | mutations are not retried automatically; the person's next submit is a new intent, which `expectedVersion` protects (`DF-05`) |
| Discard older than shown (`DF-11`) | `onSuccess` keeps the cached state when its version is newer (§ 7) |

---

## 3. The outcome, encoded

The BFF turns every API answer into a value the feature can switch on, or a throw. The feature never sees a status code.

| API answers | `<c>.server.ts` returns | Class | Screen |
|---|---|---|---|
| 2xx | the value, with its `version`, only the fields the screen needs | value | the state's page |
| 401 | never reaches a screen | refusal `unauthenticated` | the private layout's guard redirects to sign-in |
| 403 | `Forbidden` | refusal | the error page with no-permission content, or an alert beside the control |
| 404 | `null` (read) or `'not-found'` (write) | refusal | the not-found page, or an alert beside the control |
| 409, version | `'conflict'` | refusal | roll back, refetch, alert |
| 409, key still running | throws | failure `unavailable` | the error component, or an alert beside the control |
| 422 with a domain reason | the domain literal the contract declares | refusal | the command's own message |
| 422 from the contract | throws | failure `invalid` | the error component, or an alert beside the control |
| 422, `idempotency-key-reused` | throws | failure `invalid` | the error component, or an alert beside the control |
| timeout, 5xx, anything else | throws | failure | the route's error component, or an alert beside the control |

The refusal helpers live once in the client app's `features/core/`, so every capability reads the same values:

```ts
// features/core/refusals.ts
export type Forbidden = { refusal: 'forbidden'; reason: string }
export type Refusal = Forbidden | 'not-found' | 'conflict'

export const forbiddenFrom = (problem: { reason?: string }): Forbidden => ({
  refusal: 'forbidden',
  reason: problem.reason ?? 'forbidden',
})
export const isForbidden = (value: unknown): value is Forbidden =>
  typeof value === 'object' && value !== null && (value as Forbidden).refusal === 'forbidden'
export const isRefusal = (value: unknown): value is Refusal =>
  value === 'not-found' || value === 'conflict' || isForbidden(value)
export const isVersionConflict = (problem: { reason?: string }) => problem.reason === 'version-conflict'
```

```ts
// features/core/version.ts
export const isStale = (shown: number, received: number) => received < shown
```

A 409 and a 422 are told apart by the `reason` of their problem body, which the API's refusal map sets ([monorepo.md](data-flow-monorepo.md) § 5): `version-conflict` and `request-in-progress` for a 409, the command's domain reasons for a 422.

---

## 4. Server, client or both

Each file's suffix says where it runs; the build refuses a file in the wrong environment.

| Code | Runs on | File | Use it when |
|---|---|---|---|
| Contract | both | the contract module (Zod only) | a shape is shared by the browser, the BFF and the API |
| Server function | both: an RPC call in the browser, the handler on the server | `functions/<c>.functions.ts` | the browser or a loader must make the server read or write |
| API call | server only | `functions/<c>.server.ts` | the code touches the API client, the API URL, a secret or the visitor's cookie |
| Browser-only code | client only | `functions/<c>.client.ts`, read through `createClientOnlyFn` | the code touches `window`, `localStorage`, `matchMedia` |
| Query and mutation options, pure functions | both | `lib/` | always; no I/O at import |
| Critical read | server first (loader), then the cache in the browser | route file `loader` | the page must render it at once (content, 403, existence) |

```mermaid
flowchart TB
  subgraph client["Client only"]
    clientFile[".client.ts<br/>window and localStorage<br/>read through createClientOnlyFn"]
    optimistic["Optimistic cache updates"]
  end

  subgraph both["Both"]
    lib["lib/<br/>queries, mutations, pure functions"]
    functions[".functions.ts<br/>server function<br/>an RPC call in the browser, the handler on the server"]
    contract["contract<br/>Zod only"]
  end

  subgraph server["Server only"]
    loader["Loader on the first request"]
    serverFile[".server.ts<br/>API client, API URL and secrets<br/>visitor cookie"]
  end

  loader -- "reads the options of" --> lib
  optimistic -- "written by the mutations of" --> lib
  lib -- "calls" --> functions
  functions -- "validates with" --> contract
  functions -- "handler calls" --> serverFile
  serverFile -- "types from" --> contract

  classDef clientOnly fill:#dbeafe,stroke:#1d4ed8,color:#1e3a8a
  classDef bothSides fill:#f3e8ff,stroke:#7e22ce,color:#581c87
  classDef serverOnly fill:#dcfce7,stroke:#15803d,color:#14532d
  class clientFile,optimistic clientOnly
  class lib,functions,contract bothSides
  class loader,serverFile serverOnly
```

`.server.ts` takes its types from the contract, never from `.functions.ts`: the server function imports the API call, so the API call importing back would close a cycle.

---

## 5. Three validations

Not duplication: each answers a different question (`BFF-05`).

| Layer | Parses with | Purpose | If removed |
|---|---|---|---|
| Form (feature) | a form schema built from the contract | immediate feedback | the person learns of the error after the round trip |
| Server function (BFF) | `.validator(contract)` | refuse malformed input at the edge | the handler receives unknown data |
| API route (service) | the same contract, plus the rules of the domain | the invariant | invalid data reaches the store |

A form that speaks to the person derives its own schema and messages from the contract (`SCH-04`, kind 4 of [Schema First](schema-first.md) § 2):

```ts
// features/invoices/forms/invoice-rename-form-schema.ts
import { renameInvoiceBody } from '@acme/core-invoices/contract'
import { invoicesVocabulary } from '../vocabulary'

export const invoiceRenameFormSchema = renameInvoiceBody.pick({ title: true }).extend({
  title: renameInvoiceBody.shape.title.min(1, invoicesVocabulary.rename.titleRequired),
})
```

The contract's import path is the monorepo's ([monorepo.md](data-flow-monorepo.md) § 2); a single app imports it from where its `ARCHITECTURE.md` says.

---

## 6. Read flow

The loader fills the cache on the server; the route page reads the same options in the browser.

```ts
// features/invoices/lib/invoices-queries.ts
export const invoicesQueries = {
  all: ['invoices'] as const,
  detail: (id: number) =>
    queryOptions({ queryKey: ['invoices', 'detail', id], queryFn: () => getInvoiceFn({ data: { id } }) }),
}
```

```tsx
// routes/_authed/invoices/$id.tsx
export const Route = createFileRoute('/_authed/invoices/$id')({
  loader: async ({ context, params }) => {
    await context.queryClient.query(invoicesQueries.detail(Number(params.id)))
  },
  errorComponent: InvoiceErrorPage,
  component: InvoiceRoutePage,
})
```

```tsx
// features/invoices/route/invoice-route-page.tsx
export function InvoiceRoutePage() {
  const { id } = getRouteApi('/_authed/invoices/$id').useParams()
  const { data } = useSuspenseQuery(invoicesQueries.detail(Number(id)))
  if (data === null) return <InvoiceNotFoundPage />
  if (isForbidden(data)) return <InvoiceForbiddenPage />
  return <InvoiceSinglePage invoice={data} />
}
```

---

## 7. Write flow

`form → optimistic mutation → server function → API → reconcile`

```mermaid
sequenceDiagram
  participant F as Form (feature)
  participant M as Mutation (lib)
  participant C as Query cache
  participant S as Server function (BFF)
  participant A as API (service)
  F->>F: parse with the form schema
  F->>M: mutateAsync(input + new idempotency key)
  M->>C: cancel, snapshot, apply predicted state
  M->>S: renameInvoiceFn
  S->>S: validator(contract)
  S->>A: POST /invoices/:id/rename + cookie + key
  A-->>S: 200 invoice + version, or 403/404/409/422
  S-->>M: value, refusal, or throw
  M->>C: value: server state unless older · refusal or throw: restore snapshot
  M->>C: invalidate invoices.all
```

### Server function and API call

```ts
// features/invoices/functions/invoices.functions.ts
const renameInvoiceInput = z.object({
  id: invoiceId,
  body: renameInvoiceBody,
  idempotencyKey: z.uuid(),
})

export const renameInvoiceFn = createServerFn({ method: 'POST' })
  .validator(renameInvoiceInput)
  .handler(async ({ data }) => renameInvoice(data.id, data.body, data.idempotencyKey))
```

```ts
// features/invoices/functions/invoices.server.ts
const API_TIMEOUT_MS = 5_000

export async function renameInvoice(id: InvoiceId, body: RenameInvoiceBody, idempotencyKey: string) {
  const { data, error } = await createApiClient()
    .invoices({ id })
    .rename.post(body, {
      headers: { 'idempotency-key': idempotencyKey },
      fetch: { signal: AbortSignal.timeout(API_TIMEOUT_MS) },
    })
  if (!error) return data
  if (error.status === 403) return forbiddenFrom(error.value)
  if (error.status === 404) return 'not-found' as const
  if (error.status === 409 && isVersionConflict(error.value)) return 'conflict' as const
  throw new Error(`renameInvoice: ${error.status}`)
}
```

`createApiClient()` lives in `features/core/` (server only) and forwards the visitor's session cookie to the API; the timeout value is a row of the project's reliability registry.

### Optimistic mutation

Snapshot and apply in `onMutate`; restore on a refusal or a throw; on a value, the server's state wins unless the cache already shows a newer version (`DF-11`).

```ts
// features/invoices/lib/invoices-mutations.ts
type RenameInput = { id: InvoiceId; body: RenameInvoiceBody; idempotencyKey: string }

export const invoicesMutations = {
  rename: mutationOptions({
    mutationKey: ['invoices', 'rename'],
    mutationFn: (input: RenameInput) => renameInvoiceFn({ data: input }),
    onMutate: async (input, { client }) => {
      const { queryKey } = invoicesQueries.detail(input.id)
      await client.cancelQueries({ queryKey })
      const previous = client.getQueryData(queryKey)
      client.setQueryData(queryKey, (old) => (old && !isRefusal(old) ? { ...old, title: input.body.title } : old))
      return { previous }
    },
    onSuccess: (result, input, onMutateResult, { client }) => {
      const { queryKey } = invoicesQueries.detail(input.id)
      if (isRefusal(result)) return client.setQueryData(queryKey, onMutateResult?.previous)
      client.setQueryData(queryKey, (shown) =>
        shown && !isRefusal(shown) && isStale(shown.version, result.version) ? shown : result,
      )
    },
    onError: (_error, input, onMutateResult, { client }) => {
      client.setQueryData(invoicesQueries.detail(input.id).queryKey, onMutateResult?.previous)
    },
    onSettled: (_result, _error, _input, _onMutateResult, { client }) =>
      client.invalidateQueries({ queryKey: invoicesQueries.all }),
  }),
}
```

### The control that writes

The key is created with the intent, at the submit (`DF-06`). It goes in the mutation's variables, never inside `mutationFn`: a retry of the same mutation reuses its variables, so it reuses the key.

```tsx
// features/invoices/components/invoice-rename-form.tsx (the submit)
const rename = useMutation(invoicesMutations.rename)

async function submit(values: { title: string }) {
  try {
    const result = await rename.mutateAsync({
      id: invoice.id,
      body: { title: values.title, expectedVersion: invoice.version },
      idempotencyKey: crypto.randomUUID(),
    })
    if (result === 'conflict') return showAlert(invoicesVocabulary.rename.conflict)
    if (isRefusal(result)) return showAlert(invoicesVocabulary.rename.refused)
    notify(invoicesVocabulary.rename.done)
  } catch {
    showAlert(invoicesVocabulary.rename.failed)
  }
}
```

---

## 8. Normative rules (`DF-BFF-*`)

| ID | Rule | Severity | Verification |
|---|---|---|---|
| `DF-BFF-01` | Every server function **MUST** parse its input with `.validator()` built from the contract. | critical | review, test (invalid input refused) |
| `DF-BFF-02` | A read is `GET`, a write is `POST`. | high | review |
| `DF-BFF-03` | `<c>.server.ts` **MUST** translate each API answer by § 3: the value, `Forbidden`, `null` or `'not-found'`, `'conflict'`, a domain literal; anything else throws. | critical | integration test (each answer) |
| `DF-BFF-04` | `<c>.server.ts` **MUST** set a timeout and forward the session cookie, the idempotency key and `expectedVersion`; it returns only the fields the screen needs. | critical | integration test, review |
| `DF-BFF-05` | A `.server.ts` is imported only by a `.functions.ts` handler, another `.server.ts` or a test; never by a component, hook, page or barrel. It takes its types from the contract, never from `.functions.ts`. | critical | lint (import check) |
| `DF-BFF-06` | Query keys and `mutationFn` live in `lib/`, never in a component. Every param that changes the data is in the query key. | high | review, unit test |
| `DF-BFF-07` | An optimistic write **MUST** snapshot in `onMutate`, restore on a refusal or a throw, keep a newer cached version over an older answer, and invalidate the capability's queries on settle. | critical | unit test (each outcome) |
| `DF-BFF-08` | The idempotency key **MUST** be created at the submit and passed in the mutation's variables, never inside `mutationFn`. Mutations are not retried automatically. | critical | review, unit test |
| `DF-BFF-09` | Browser storage is touched only in a `.client.ts`, read through `createClientOnlyFn`. | high | lint, review |

**Owned elsewhere, applied here.** `SCH-03`, `SCH-04` (schemas, [Schema First](schema-first.md)), `BFF-07` (payload types inferred from the contract, never written by hand), `BFF-08` (the API declares its response map), `BFF-09` (the upstream version and prefix never in browser code).

---

## 9. Invalidation

Without optimism, the `feature-scaffold` rule holds: a saved change invalidates the capability's queries, a refusal invalidates nothing. With optimism, the write also invalidates on a refusal, because the snapshot it restored may itself be stale: a `conflict` means the server holds a newer version.

---

## References

- Fronteira do BFF
