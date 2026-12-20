# Capabilities

<!-- One row per capability. What a capability is, and the four questions before adding one: Feature Architecture § 2. A new capability is the product owner's decision. -->

| Capability | Owns (data no other writes) | Domain | Store | Server apps | Client apps | Doc |
|---|---|---|---|---|---|---|
| activity | `activity_events` | `packages/core/activity` | `packages/infra/database` | — | — | [activity.md](activity.md) |
| jobs | `jobs` | `packages/core/jobs` | `packages/infra/database` | — | — | [jobs.md](jobs.md) |
| tasks | `tasks` | `packages/core/tasks` | `packages/infra/database` | `apps/api` | `apps/web`, `apps/admin` | [tasks.md](tasks.md) |
| users | o `name` de `users` | `packages/core/users` | `packages/infra/database` | `apps/api` | `apps/admin` | [users.md](users.md) |

## Edges between capabilities

<!-- How one capability reaches another, and when a shared piece moves: Feature Architecture § 10. -->

| Consumer | Owner | Through (port or door) | What | Consumers of the owner |
|---|---|---|---|---|
| users | auth | nenhuma porta: o store `users` escreve `members` direto | cria e apaga a filiação | Better Auth (admin: organização, membros, convites) |
| activity | users | nenhuma porta: o store `activity` faz join em `users` | o nome do autor | `apps/api`, `apps/admin` |
| jobs | auth | nenhuma porta: o store `jobs` lê `organizations` | a lista de organizações | `apps/api`, `apps/admin` |

Os pacotes de `packages/core/` importam só `zod`: as três arestas ficam nos stores de `packages/infra/database`, sem porta nem decisão registrada. O `mono-review` aponta a primeira como crítica (`ARCH-06`, dois escritores em `members`) e as outras duas como altas (`ARCH-07`).

Definitions: [Feature Architecture § 2](../foundations/feature-architecture.md#2-capability-and-feature),
[§ 10](../foundations/feature-architecture.md#10-one-capability-reaching-another).
