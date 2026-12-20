---
title: Feature Architecture, worked example and folder trees
kind: foundation
description: "One feature written through every layer of Feature Architecture (section 9) and the map of every documented folder tree, which one governs which scale and where they disagree (section 17). Read it to see the rules applied to code, or to audit a repository against the governing tree."
version: 1.0.1
origin: tc96-claude
local-changes: []
rules: [ARCH, ARCH-APP]
aliases:
  - Feature Architecture example
---
# Feature Architecture, worked example and folder trees

## Contents

- [9. A feature, end to end](#9-a-feature-end-to-end)
- [17. The documented folder trees](#17-the-documented-folder-trees)

Sections 9 and 17 of [Feature Architecture](feature-architecture.md), kept here under their own numbers because other docs cite them. The rules are in that note; this file adds none.

---

## 9. A feature, end to end

Feature: **"an admin cancels an active contract, giving a reason; a closed contract cannot be cancelled."** Capability: `contracts`. It lands in one column and creates no folder:

| Node | Unit | File | Change |
| --- | --- | --- | --- |
| Contract | `core/contracts` | `contracts.contract.ts` | add `cancelContractBody` (with `expectedVersion`), `version` and `cancelReason` in `contractView`, the command's refusal union |
| Rule | `core/contracts` | `contracts.rules.ts` | add `canCancel`: the actor first, then the status |
| Refusal | `core/contracts` | `contracts.refusals.ts` | add `contract-not-active` and its siblings |
| Gateway | `core/contracts` | `contracts.gateways.ts` | add `findCancellation`, `cancel` |
| Use-case | `core/contracts` | `contracts.use-cases.ts` | add `cancelContract(actor, command)` |
| Table, migration | `infra/database` | `schemas/contracts.ts`, `schemas/idempotency.ts`, `drizzle/` | add `cancel_reason`, `cancelled_at`, `version`; the key table with its payload hash |
| Store | `infra/database` | `src/contracts/contracts.store.ts` | implement `cancel`: key, version-checked write and answer in one transaction |
| Route | `apps/api` | `features/contracts/contracts.routes.ts` | add `POST /contracts/:id/cancel` |
| Refusal map | `apps/api` | `features/contracts/contracts.refusals.ts` | `contract-not-active` → 422 |
| Client call | `apps/admin` | `features/contracts/lib/contracts-api.ts` | add `cancelContract` |
| Screen | `apps/admin` | `features/contracts/components/cancel-contract-dialog.tsx` | new; exported from the barrel |

The code below is the shape of each node; the `mono-write` skill holds the same feature with its tests, the session plugin and the migration, checked with `tsc`, `drizzle-kit generate` and `bun test`.

### Domain: `packages/core/contracts`

```ts
// src/contracts.contract.ts — written by hand; no import of infra (ARCH-10); the refusals are declared here (DF-MONO-02)
import { z } from 'zod'

export const contractId = z.uuid()
export const contractStatus = z.enum(['active', 'cancelled', 'expired'])

export const actor = z.object({ userId: z.uuid(), role: z.enum(['admin', 'member']) })

export const cancelContractBody = z.strictObject({
  reason: z.string().trim().min(10).max(500),
  expectedVersion: z.number().int().nonnegative(),
})

export const contractView = z.object({
  id: contractId,
  status: contractStatus,
  cancelReason: z.string().nullable(),
  version: z.number().int().nonnegative(),
})

export const cancelContractRefusal = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('forbidden'), reason: z.literal('not-admin') }),
  z.object({ kind: z.literal('contract-not-found'), contractId }),
  z.object({ kind: z.literal('contract-not-active'), contractId, status: contractStatus }),
  z.object({ kind: z.literal('version-conflict'), contractId }),
  z.object({ kind: z.literal('idempotency-key-reused'), contractId }),
])

export type ContractId = z.infer<typeof contractId>
export type ContractStatus = z.infer<typeof contractStatus>
export type Actor = z.infer<typeof actor>
export type CancelContractBody = z.infer<typeof cancelContractBody>
export type ContractView = z.infer<typeof contractView>
export type CancelContractRefusal = z.infer<typeof cancelContractRefusal>
```

```ts
// src/contracts.refusals.ts — a business "no", no HTTP status (ARCH-APP-05)
import type { CancelContractRefusal as Refusal, ContractId, ContractStatus } from './contracts.contract'

export const forbidden = (): Refusal => ({ kind: 'forbidden', reason: 'not-admin' })
export const contractNotFound = (contractId: ContractId): Refusal => ({ kind: 'contract-not-found', contractId })
export const versionConflict = (contractId: ContractId): Refusal => ({ kind: 'version-conflict', contractId })
export const idempotencyKeyReused = (contractId: ContractId): Refusal => ({ kind: 'idempotency-key-reused', contractId })
export const contractNotActive = (contractId: ContractId, status: ContractStatus): Refusal => ({
  kind: 'contract-not-active',
  contractId,
  status,
})
```

```ts
// src/contracts.rules.ts — pure: no I/O, no clock, no framework; authorizes first (DF-MONO-03)
import type { Actor, CancelContractRefusal, ContractView } from './contracts.contract'
import { contractNotActive, forbidden } from './contracts.refusals'

export function canCancel(actor: Actor, contract: ContractView): CancelContractRefusal | null {
  if (actor.role !== 'admin') return forbidden()
  if (contract.status !== 'active') return contractNotActive(contract.id, contract.status)
  return null
}
```

```ts
// src/contracts.gateways.ts — the port belongs to the domain (ARCH-05); no transaction crosses it
import type { ContractId, ContractView } from './contracts.contract'

export type CancelInput = {
  id: ContractId
  actorId: string
  idempotencyKey: string
  reason: string
  expectedVersion: number
  at: Date
}

export type CancelAnswer =
  | { ok: true; view: ContractView }
  | { ok: false; failure: 'version-conflict' | 'idempotency-key-reused' }

export interface ContractsGateway {
  findById(id: ContractId): Promise<ContractView | null>
  findCancellation(input: CancelInput): Promise<CancelAnswer | null>
  cancel(input: CancelInput): Promise<CancelAnswer>
}
```

```ts
// src/contracts.use-cases.ts — receives its ports; never builds them
import type { Result } from '@acme/shell'
import type {
  Actor,
  CancelContractBody,
  CancelContractRefusal,
  ContractId,
  ContractView,
} from './contracts.contract'
import type { CancelAnswer, CancelInput, ContractsGateway } from './contracts.gateways'
import { contractNotFound, idempotencyKeyReused, versionConflict } from './contracts.refusals'
import { canCancel } from './contracts.rules'

type Deps = { contracts: ContractsGateway; clock: () => Date }
type CancelCommand = { id: ContractId; body: CancelContractBody; idempotencyKey: string }
type Outcome = Result<ContractView, CancelContractRefusal>

function toOutcome(answer: CancelAnswer, id: ContractId): Outcome {
  if (answer.ok) return { ok: true, value: answer.view }
  const refusal = answer.failure === 'version-conflict' ? versionConflict(id) : idempotencyKeyReused(id)
  return { ok: false, refusal }
}

export function createContractsUseCases({ contracts, clock }: Deps) {
  return {
    async getContract(id: ContractId): Promise<Outcome> {
      const contract = await contracts.findById(id)
      return contract ? { ok: true, value: contract } : { ok: false, refusal: contractNotFound(id) }
    },

    async cancelContract(actor: Actor, command: CancelCommand): Promise<Outcome> {
      const input: CancelInput = {
        id: command.id,
        actorId: actor.userId,
        idempotencyKey: command.idempotencyKey,
        reason: command.body.reason,
        expectedVersion: command.body.expectedVersion,
        at: clock(),
      }
      const replay = await contracts.findCancellation(input)
      if (replay) return toOutcome(replay, command.id)

      const contract = await contracts.findById(command.id)
      if (!contract) return { ok: false, refusal: contractNotFound(command.id) }

      const refusal = canCancel(actor, contract)
      if (refusal) return { ok: false, refusal }

      return toOutcome(await contracts.cancel(input), command.id)
    },
  }
}

export type ContractsUseCases = ReturnType<typeof createContractsUseCases>
```

### Infra: `packages/infra/database`

The store claims the idempotency key with a hash of the command, runs the version-checked write and stores the answer, in one transaction scoped to the actor (`DF-MONO-04`, `DF-MONO-05`). The same key with another hash is `idempotency-key-reused`; with the same hash, the stored answer. The write:

```ts
// src/contracts/contracts.store.ts, inside cancel's transaction (the key was claimed first)
const [row] = await tx
  .update(contracts)
  .set({
    status: 'cancelled',
    cancelReason: input.reason,
    cancelledAt: input.at,
    version: sql`${contracts.version} + 1`,
  })
  .where(
    and(eq(contracts.id, input.id), eq(contracts.version, input.expectedVersion), eq(contracts.status, 'active')),
  )
  .returning()
if (!row) {
  await tx.delete(idempotencyKeys).where(keyIs(input))
  return { ok: false, failure: 'version-conflict' }
}
```

### Server app: `apps/api`

```ts
// src/features/contracts/contracts.refusals.ts — one status and one reason per refusal (DF-MONO-06)
import type { CancelContractRefusal } from '@acme/core-contracts/contract'
import type { Problem } from '../../http/problem'

type Mapped = { status: 403 | 404 | 409 | 422; body: Problem }

const problem = (status: Mapped['status'], type: string, title: string, reason?: string): Mapped => ({
  status,
  body: { type, title, status, reason },
})

export function toProblem(refusal: CancelContractRefusal): Mapped {
  switch (refusal.kind) {
    case 'forbidden':
      return problem(403, 'forbidden', 'Only an admin can cancel a contract', refusal.reason)
    case 'contract-not-found':
      return problem(404, 'contract-not-found', 'Contract not found')
    case 'version-conflict':
      return problem(409, 'version-conflict', 'The contract changed', 'version-conflict')
    case 'idempotency-key-reused':
      return problem(422, 'idempotency-key-reused', 'The key was used for another request', 'idempotency-key-reused')
    case 'contract-not-active':
      return problem(422, 'contract-not-active', 'Only an active contract can be cancelled', 'contract-not-active')
  }
}
```

```ts
// src/features/contracts/contracts.routes.ts — validates, calls the use-case, maps the refusal
import { Elysia } from 'elysia'
import { z } from 'zod'
import type { ContractsUseCases } from '@acme/core-contracts'
import { cancelContractBody, contractId, contractView } from '@acme/core-contracts/contract'
import { problemSchema } from '../../http/problem'
import { session } from '../../http/session'
import { toProblem } from './contracts.refusals'

export const contractsRoutes = (contracts: ContractsUseCases) =>
  new Elysia({ prefix: '/contracts' }).use(session).post(
    '/:id/cancel',
    async ({ params, body, headers, actor, status }) => {
      const result = await contracts.cancelContract(actor, {
        id: params.id,
        body,
        idempotencyKey: headers['idempotency-key'],
      })
      if (result.ok) return result.value
      const problem = toProblem(result.refusal)
      return status(problem.status, problem.body)
    },
    {
      params: z.object({ id: contractId }),
      headers: z.object({ 'idempotency-key': z.uuid() }),
      body: cancelContractBody,
      response: {
        200: contractView,
        401: problemSchema,
        403: problemSchema,
        404: problemSchema,
        409: problemSchema,
        422: problemSchema,
      },
    },
  )
```

```ts
// src/app.ts — the composition root: the only file that sees domain and infra (ARCH-APP-04)
import { Elysia } from 'elysia'
import { createBillingUseCases } from '@acme/core-billing'
import { createContractsUseCases } from '@acme/core-contracts'
import { createContractsStore, type Database } from '@acme/infra-database'
import { billingRoutes } from './features/billing'
import { contractsRoutes } from './features/contracts'

export function createApp({ db, clock }: { db: Database; clock: () => Date }) {
  const contracts = createContractsUseCases({ contracts: createContractsStore(db), clock })
  const billing = createBillingUseCases({
    contractStatus: {
      isActive: async (id) => {
        const result = await contracts.getContract(id)
        return result.ok && result.value.status === 'active'
      },
    },
  })
  return new Elysia().use(contractsRoutes(contracts)).use(billingRoutes(billing))
}

export type App = ReturnType<typeof createApp>
```

`createApp` takes the database so a test passes PGlite; the entrypoint calls it with `createDatabase(env.DATABASE_URL)`. The `session` plugin resolves `actor` and answers 401 without a session.

### Client app: `apps/admin`

```ts
// src/features/core/api/api-client.ts — the one typed client (ARCH-APP-06)
import { treaty } from '@elysia/eden'
import type { App } from '@acme/api/app'
import { clientEnv } from '../../../client-env'

export const api = treaty<App>(clientEnv.VITE_API_URL, { parseDate: false, fetch: { credentials: 'include' } })
```

```ts
// src/features/contracts/lib/contracts-api.ts — the payload type from the contract (ARCH-12); each answer translated (DF-MONO-07)
import type { CancelContractBody } from '@acme/core-contracts/contract'
import { api } from '../../core/api/api-client'
import { forbiddenFrom, isVersionConflict } from '../../core/refusals'

export async function cancelContract(id: string, body: CancelContractBody, idempotencyKey: string) {
  const { data, error } = await api.contracts({ id }).cancel.post(body, {
    headers: { 'idempotency-key': idempotencyKey },
  })
  if (!error) return data
  if (error.status === 403) return forbiddenFrom(error.value)
  if (error.status === 404) return 'not-found' as const
  if (error.status === 409 && isVersionConflict(error.value)) return 'conflict' as const
  if (error.status === 422 && error.value.reason === 'contract-not-active') return 'contract-not-active' as const
  throw new Error(`cancelContract: ${error.status}`)
}
```

The dialog validates the reason with the client's own schema in `features/contracts/forms/`, calls `cancelContract` through a mutation in `lib/`, and the barrel exports `CancelContractDialog`. Nothing in `apps/admin` imports a value from `@acme/core-contracts`.

---

## 17. The documented folder trees

Every folder tree this repository documents, which one governs which scale, and where they disagree. An audit compares a repository with the governing tree of each scale; a tree marked *older* is read for its reasons, not copied.

### Which tree governs which scale

| Scale | Governing tree | Also documents it |
| --- | --- | --- |
| Monorepo: `apps/` and `packages/` | § 7 of this note | Monorepo com Bun § 2 (*older*: `apps/server`, `packages/config`, no `core` or `infra`); `docs/STRUCTURE.md`, which each project fills |
| Capability package `packages/core/<c>` | § 7, "A capability package" | [Schema First](schema-first.md) § 2 (where each schema lives) |
| Store `packages/infra/database` | § 9, "Infra" | the skill `drizzle-schema` |
| Server app `apps/api/src/` | § 8.1 | Monorepo com Bun § 3, "Fatia do servidor" (*older*) |
| Client app `apps/<client>/src/`, outside its features | § 8.2 | — |
| Client feature folder, generic React | § 8.2; exposure and imports in [React feature folder](../stack/react/react-feature-folder.md) (`REACT-ARCH-*`) | decisões e divergências § 4 (*older*: `api/`, `types/`, `stores/`, `utils/`) |
| Client feature folder, TanStack Start admin | the skill `feature-scaffold`, `tanstack-start/layers.md` | — |
| Test cases | the skill `test-management`: `test-cases/<area>/<c>.md` | — |

### The whole tree, one capability

The trees of §§ 7 to 9 joined for one capability, `contracts`, served by one API and one admin. Every line is a unit or a role from those sections; nothing here adds a rule.

```
acme/
├── package.json · biome.json                     workspaces; boundary overrides (§ 13)
├── apps/
│   ├── api/src/
│   │   ├── index.ts · app.ts · env.ts            listen; composition root (type App); env read once
│   │   ├── http/                                 generic: problem format, CORS, auth context
│   │   └── features/contracts/                   entry adapters of the capability
│   │       ├── contracts.routes.ts · contracts.refusals.ts · contracts.routes.test.ts
│   │       └── index.ts                          door
│   └── admin/src/
│       ├── routes/ (or pages/)                   the router's files: mount a feature page, decide nothing
│       ├── layouts/                              frames and their providers; know no capability
│       ├── features/
│       │   ├── core/                             app-wide: the one API client, session, shell pieces
│       │   └── contracts/                        client side of the capability
│       │       ├── pages/ · components/ · hooks/ · lib/ (or api/)
│       │       └── index.ts                      door
│       ├── components/ · hooks/                  generic, used by two or more features
│       ├── config/                               constants.ts, vocabulary.ts, named configuration
│       └── env.ts
├── packages/
│   ├── shell/                                    values every capability shares: ids, money, Result
│   ├── core/
│   │   └── contracts/src/
│   │       ├── contracts.contract.ts · .use-cases.ts · .rules.ts · .refusals.ts · .gateways.ts
│   │       └── index.ts                          doors: ".", "./contract", "./gateways"
│   ├── infra/database/src/contracts/contracts.store.ts   implements the gateways
│   └── env/ · helpers/ · ui/ · vocabulary/       generic
└── test-cases/<area>/contracts.md                one scenario per acceptance criterion
```

The key `contracts` appears in five places; an audit that finds it under a second spelling (`contract`, `agreements`) in any of them has an `ARCH-01` finding.

### Where the trees disagree

| Point | This note | Other source | Governs |
| --- | --- | --- | --- |
| Server capability folder | `features/<c>/` (§ 8.1, `ARCH-APP-02`) | `ARCH-01`'s text also names `modules/<c>` | `features/<c>/`; `modules/<c>` is an earlier name a repository may still carry |
| Server slice files | `<c>.routes.ts`, `<c>.refusals.ts`; the contract in `core` | Monorepo com Bun: `<c>.schema.ts`, `<c>.mapper.ts` in the server slice | this note when the repository has `packages/core`; the older slice when the server is a BFF over a third-party upstream with no domain package |
| Client data folder | `lib/` (§ 8.2) | `api/` (the older React anatomy, Monorepo com Bun); `functions/` + `lib/` (TanStack Start profile) | the profile when the app matches its markers; otherwise the repository's own name, used the same way in every feature |
| Client schemas | the contract from `core`; a form's own schema | `types/` (the older React anatomy); `schemas/` (Monorepo com Bun); `forms/` (TanStack Start profile) | one name per repository; a folder with two kinds of content (schemas and derived types) is split (Monorepo com Bun § 3) |
| Router files inside a feature | the router's files stay in `routes/` or `pages/` at the app root | `features/<c>/routes/` with virtual routes (Monorepo com Bun); `route/` (TanStack Start profile) | the repository's router setup; a route moved into a feature needs the virtual route config or it disappears without an error |
| Client state | the layout's store, created per mount (`ARCH-APP-09`) | `stores/` inside the feature (the older React anatomy) | a feature's `stores/` only for state no layout owns and no server caches |

The repository's own `AGENTS.md` and `docs/ARCHITECTURE.md` win over every row: a repository that chose one name and uses it everywhere is consistent; a repository with two names for one role has a finding.
