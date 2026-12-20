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

Nenhuma aresta hoje: cada pacote de `packages/core/` importa só `zod`, e as capacidades se compõem em `apps/api`.

Definitions: [Feature Architecture § 2](../foundations/feature-architecture.md#2-capability-and-feature),
[§ 10](../foundations/feature-architecture.md#10-one-capability-reaching-another).
