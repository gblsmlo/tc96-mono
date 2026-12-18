# <Feature>

Status: planned · Capability: tenancy · PR: —

## Sentence

<!-- Who can do what, and how we know it is done. It belongs to tenancy because tenancy's contract or rules change. -->

## Acceptance criteria

<!-- Each one a sentence that can be false. Level and proof follow ../../../TESTING.md. -->

| # | Criterion | Level | Proof (test file) |
|---|---|---|---|

## Landing

<!-- One row per unit of the vertical the feature touches. No row creates a folder named after the feature. -->

| Layer | Unit | Change |
|---|---|---|
| Contract | `packages/core/tenancy` | ... |
| Rules and refusals | `packages/core/tenancy` | ... |
| Store | `packages/infra/<store>/src/tenancy` | ... |
| Server app | `apps/<server>/src/features/tenancy` | ... |
| Client app | `apps/<client>/src/features/tenancy` | ... |

## Actions

<!-- One row per write or read, following ../../../design-docs/data-flow.md. -->

| Action | Route | Input | Optimistic change | Service command | Errors handled | Reconcile |
|---|---|---|---|---|---|---|

## Reaches

<!-- Other capabilities this feature needs, through a port or a door. Add the edge to ../../index.md. -->

| Capability | Through | What |
|---|---|---|

## Out of scope

## Open questions

| Question | Who decides |
|---|---|
