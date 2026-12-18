# Capabilities

<!-- One row per capability. Its key is the same in every unit of its vertical. -->

| Capability | Owns (data no other writes) | Domain | Store | Server apps | Client apps | Doc |
|---|---|---|---|---|---|---|
| tenancy | | `packages/core/tenancy` | | | | [tenancy.md](tenancy/tenancy.md) |

## Edges between capabilities

<!-- Port first, door second, never data. Count consumers per owner: at the third, move the piece to the shared kernel. -->

| Consumer | Owner | Through (port or door) | What | Consumers of the owner |
|---|---|---|---|---|

## Is it a capability?

All four must be yes, and the product owner decides:

1. Is it a noun the business uses, with no screen or technology in its name?
2. Does it own data no other capability writes?
3. Does it have rules of its own, such as refusals the product enforces?
4. Would it survive a redesign of every screen?

Otherwise it grows an existing capability.
