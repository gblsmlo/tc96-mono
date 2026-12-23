# tasks

Status: verified · Applies to: monorepo, feature-based

As tarefas de uma organização: criar, listar, ler, renomear e concluir.

## Data it owns

- `tasks` (tabela de tenant, `packages/infra/database/src/schemas/tasks.ts`): só esta capacidade escreve.

## Rules and refusals

- Título de 1 a 200 caracteres, sem espaços nas pontas (`packages/core/tasks/src/contract.ts`).
- Uma mudança vazia (`{}`) é recusada antes do store.
- Uma task de outra organização não existe para quem pede: o api responde 404.

## Vertical

| Layer | Unit |
|---|---|
| Domain | `packages/core/tasks` |
| Store | `packages/infra/database/src/stores/tasks.ts` |
| Server app | `apps/api/src/features/tasks` |
| Client app | `apps/web/src/features/tasks`, `apps/admin/src/features/tasks` |

## Doors

| Export | Holds | Imported by |
|---|---|---|
| `.` | casos de uso (`createTask`, `getTask`, `updateTask`) e a porta `TasksGateway` | `apps/api`, `packages/infra/database` |
| `./contract` | os schemas Zod e os tipos (`createTaskBody`, `updateTaskBody`, `listTasksQuery`, `taskResponse`, `taskPage`) | `apps/api`, `apps/admin`, `apps/web` |

## Reaches

Nenhuma: o pacote importa só `zod`, e o store só lê e escreve `tasks`.

## Features

| Feature (who can do what, done when) | Spec | Status | PR |
|---|---|---|---|
| Um membro lista, cria e conclui as tasks da organização | [test-cases/tasks/admin-tasks.md](../../test-cases/tasks/admin-tasks.md) | shipped | — |
| Um membro entra e lista as tasks da organização no app de celular | [test-cases/tasks/mobile-tasks.md](../../test-cases/tasks/mobile-tasks.md) | in progress | — |

## Tests

The level of each unit: [../TESTING.md](../TESTING.md), "By unit".
