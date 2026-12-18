# tenancy

Status: draft · Applies to: monorepo, feature-based

<!-- One line: what the business does here, with no screen or technology. -->

## Data it owns

<!-- Entities only this capability writes. -->

## Rules and refusals

<!-- A refusal is a business "no", e.g. "a closed contract cannot be cancelled". -->

## Vertical

| Layer | Unit |
|---|---|
| Domain | `packages/core/tenancy` |
| Store | `packages/infra/<store>/src/tenancy` |
| Server app | `apps/<server>/src/features/tenancy` |
| Client app | `apps/<client>/src/features/tenancy` |

## Doors

| Export | Holds | Imported by |
|---|---|---|
| `.` | use-cases | server apps |
| `./contract` | what a caller may send and see | every caller |
| `./gateways` | ports | infra |

## Reaches

<!-- Other capabilities this one needs: through a port it declares, or another's door. Never their data. -->

| Capability | Through | What |
|---|---|---|

## Features

<!-- A feature closes when it ships; its trace is the spec, the issue and the PR, never a folder in the code.
A spec starts from specs/_template.md. Status: planned, active or shipped. -->

| Feature (who can do what, done when) | Spec | Status | PR |
|---|---|---|---|

## Tests

Each unit of the vertical has its level: [../../TESTING.md](../../TESTING.md),
"By layer of the vertical".

## Decisions

<!-- Links to ../../design-docs/ whose Scope is tenancy. -->
