# jobs

Status: verified · Applies to: monorepo, feature-based

A fila de tarefas em segundo plano de cada organização: enfileirar, pegar, repetir e limpar.

## Data it owns

- `jobs` (tabela de tenant, `packages/infra/database/src/schemas/jobs.ts`): só esta capacidade escreve.

## Rules and refusals

- Um claimer por job (`FOR UPDATE SKIP LOCKED`), com lease.
- Até 3 tentativas (espera de 1 e 5 minutos); depois, `dead`.
- Um `dedupeKey` vivo na mesma organização não cria outro job.
- `done` com mais de 30 dias é apagado; `dead` fica.

As regras completas estão no [README do pacote](../../packages/core/jobs/README.md).

## Vertical

| Layer | Unit |
|---|---|
| Domain | `packages/core/jobs` |
| Store | `packages/infra/database/src/stores/jobs.ts` |
| Server app | nenhum ainda: não há worker nem rota que enfileire |
| Client app | nenhum |

## Doors

| Export | Holds | Imported by |
|---|---|---|
| `.` | os casos de uso (`readJob`, `complete`, `fail`, `release`, `renew`, `purgeDone`), as regras de retry e retenção e a porta `JobsGateway` | `packages/infra/database` |
| `./contract` | os schemas Zod e os tipos (`enqueueJobInput`, `jobRecord`, `jobKind`, `jobState`) | `packages/infra/database` |

## Reaches

O pacote importa só `zod`; o alcance é no store.

| Capability | Through | What |
|---|---|---|
| auth | o `createOrganizationStore` de `packages/infra/database/src/stores/auth.ts`, passado ao `createJobStore(db, organizations)` | os ids das organizações que `claim` e `purgeDone` visitam |

## Features

| Feature (who can do what, done when) | Spec | Status | PR |
|---|---|---|---|
| nenhuma ainda: o pacote existe, sem app que o use | — | planned | — |

## Tests

The level of each unit: [../TESTING.md](../TESTING.md), "By unit".
