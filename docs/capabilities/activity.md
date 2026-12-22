# activity

Status: verified · Applies to: monorepo, feature-based

A trilha só de acréscimo do que aconteceu com cada registro de uma organização, para auditoria.

## Data it owns

- `activity_events` (tabela de tenant, `packages/infra/database/src/schemas/activity.ts`): só esta capacidade escreve, e nunca altera nem apaga.

## Rules and refusals

- O evento entra na mesma transação da escrita que descreve.
- Ação no formato `<entidade>.<verbo>`; tipo de entidade em snake_case.
- `changes` guarda valores só de campos de catálogo fechado.

As regras completas estão no [README do pacote](../../packages/core/activity/README.md).

## Vertical

| Layer | Unit |
|---|---|
| Domain | `packages/core/activity` |
| Store | `packages/infra/database/src/stores/activity.ts` |
| Server app | nenhum ainda: nenhum app grava nem lê a trilha |
| Client app | nenhum |

## Doors

| Export | Holds | Imported by |
|---|---|---|
| `.` | `recordActivity`, `listActivity`, `diffFields` e as portas `ActivityGateway` e `ActorNames` | `packages/infra/database` |
| `./contract` | os schemas Zod e os tipos (`recordActivityInput`, `listActivityQuery`, `activityPage`) | `packages/infra/database` |

## Reaches

O pacote importa só `zod`; o alcance é por porta.

| Capability | Through | What |
|---|---|---|
| users | a porta `ActorNames` (`namesOf`), que a raiz de composição preenche com o `getUserNames` de `@tc96/users` | o nome do autor de cada evento; um usuário apagado vira autor nulo |

## Features

| Feature (who can do what, done when) | Spec | Status | PR |
|---|---|---|---|
| nenhuma ainda: o pacote existe, sem app que o use | — | planned | — |

## Tests

The level of each unit: [../TESTING.md](../TESTING.md), "By unit".
