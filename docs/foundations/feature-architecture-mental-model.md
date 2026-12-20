---
title: Feature Architecture Mental Model
description: "The node and edge map of Feature Architecture: the nodes of a capability's vertical, the edges allowed between them, the public surface of each unit and the paths a request takes. Read it to draw a request on the model before a build and to check the diff against it after; the rules each edge enforces are in Feature Architecture."
kind: foundation
version: 1.0.1
origin: tc96-claude
local-changes: []
docs:
  - https://turborepo.dev/docs/core-concepts/package-types
  - https://turborepo.dev/docs/crafting-your-repository/structuring-a-repository
  - https://nx.dev/docs/kb/project-dependency-rules
  - https://nx.dev/blog/mastering-the-project-boundaries-in-nx
  - https://jimmybogard.com/vertical-slice-architecture/
  - https://jmgarridopaz.github.io/content/hexagonalarchitecture
---

# Feature Architecture Mental Model

The internal representation the `architect` builds of a solution before anyone writes code, and checks against after the build. Every request is drawn on this model: which capability it lives in, which nodes it adds or changes, which edges it uses, and where the repository today differs from the target.

The model is the target. A repository that differs from it is not wrong to follow: the difference is a finding with a staged change.

The concepts behind it (capability, feature, vertical, layers, boundaries) and the `ARCH-*` rules that each edge below enforces are in [Feature Architecture](feature-architecture.md). This file is the drawing tool; that one is the rulebook.

## 1. The picture

```
                    ┌──────────────── capability <c> (one vertical) ────────────────┐
                    │                                                               │
 person ─► screen ─►│ client api ┈┈ type App ┈┈► route / job / webhook               │
           (admin)  │ (Eden)                     (apps/api: entry adapter)          │
                    │                                   │ validates with contract   │
                    │                                   ▼                           │
                    │                    use-case (driver port) ─► rules           │
                    │                    packages/core/<c>         refusals        │
                    │                                   │                           │
                    │                                   ▼                           │
                    │                    gateway (driven port, interface)           │
                    │                                   ▲ implements                │
                    │              store (Drizzle)   provider client (SDK)          │
                    │              infra/database    infra/<provider>               │
                    └───────────────────────────────────────────────────────────────┘
 exits: rows written, response, provider call, event emitted, message sent
```

Three readings of the same picture:
- **Vertical.** Everything a capability needs lives in its vertical; slices stay loosely coupled to each other and tightly coupled inside (Bogard).
- **Hexagon.** The domain depends on nothing technical. Entry adapters call it; exit adapters implement the gateways it declares. The ports belong to the domain (ports and adapters).
- **Graph.** Apps are the end of the package graph: nothing imports an app, except the client's type-only import of `type App` that Eden requires (Turborepo, `MONO-03`).

## 2. Nodes

| Node | Is | Lives in | Tool |
| --- | --- | --- | --- |
| Screen | what the person sees and does | `apps/admin/src/features/<c>/pages`, `components`, `route` | React, TanStack Router |
| Client api | the calls, queries and mutations over the API | `apps/admin/src/features/<c>/lib` | Eden (`treaty<App>`), TanStack Query |
| Api client | the one Eden instance | `apps/admin/src/features/core/api/api-client.ts` | Eden |
| Form schema | what a form accepts | `apps/admin/src/features/<c>/forms` | Zod, react-hook-form |
| Entry adapter | an HTTP route, a job, a webhook | `apps/api/src/features/<c>/<c>.routes.ts`, `<c>.jobs.ts`, `<c>.webhooks.ts` | Elysia |
| Contract | what a caller may send and see: body, query, response | `packages/core/<c>/src/<c>.contract.ts` | Zod, written by hand, no import of infra |
| Use-case | a driver port: one thing the capability does | `packages/core/<c>/src/<c>.use-cases.ts` | plain TypeScript |
| Rules | the business rules, pure | `packages/core/<c>/src/<c>.rules.ts` | plain TypeScript |
| Refusal | a business "no" as a typed value, no HTTP | `packages/core/<c>/src/<c>.refusals.ts` | plain TypeScript |
| Gateway | a driven port: an interface the domain needs | `packages/core/<c>/src/<c>.gateways.ts` | plain TypeScript |
| Table | storage shape and its generated schemas | `packages/infra/database/src/schemas/<c>.ts` | Drizzle, drizzle-zod |
| Store | the queries; implements a gateway | `packages/infra/database/src/<c>/<c>.store.ts` | Drizzle |
| Migration | a change of storage | `packages/infra/database/drizzle/` | drizzle-kit |
| Provider client | an external system; implements a gateway | `packages/infra/<provider>/src/client.ts` | the provider's SDK |
| Provider error | an SDK failure translated | `packages/infra/<provider>/src/errors.ts` | |
| Problem | the one HTTP error format | `apps/api/src/http/problem/` | `application/problem+json` (RFC 9457) |
| Refusal map | refusal to problem, per module | `apps/api/src/features/<c>/<c>.refusals.ts` | |
| Composition | wires stores and providers into use-cases | `apps/api/src/app.ts` | |
| Env | reads the environment, once per app | `apps/api/src/env.ts`, `apps/admin/src/client-env.ts`, built with `packages/env` | Zod, t3-env |
| Helper | pure, no domain, no I/O | `packages/helpers` | |
| Shell | domain values several capabilities share | `packages/shell` | |
| Vocabulary | product text and locale | `packages/vocabulary` | |
| UI kit | visual components, no domain | `packages/ui` or the client's UI folder | |

## 3. Edges

| From | May import | Never imports |
| --- | --- | --- |
| `apps/api`, `apps/worker` | `core/*`, `infra/*`, `env`, `helpers` | another app |
| `apps/admin` | `type App` from `@<scope>/api/app` (type-only, one file), `core/<c>` contract types, or the values of its isomorphic contract entry (one that reaches only Zod), `ui`, `env`, `helpers`, `vocabulary` | `infra`, any other value from `core`, any value from `api` |
| `core/<c>` | `shell`, `helpers`, Zod | `infra`, Drizzle, an SDK, an app, another capability except through its public surface |
| `infra/database` | `core/*` gateways and types, Drizzle | apps |
| `infra/<provider>` | `core/*` gateways and types, its SDK | apps, `infra/database` |
| `env` | its schema library | anything else in the repository |
| `helpers`, `vocabulary` | each other at most | `core`, `infra`, apps |
| `ui` | `helpers` | `core`, `infra`, apps |

Only an app reads the environment; a package receives configuration as a parameter. Only `infra/<provider>` imports an SDK. Only `app.ts` knows which store or client fills which gateway.

## 4. Public surface

| Unit | Public | Private |
| --- | --- | --- |
| `apps/api` | `type App`, through `exports: { "./app" }` | every module, plugin, helper |
| Any other app | nothing | everything |
| `core/<c>` | its `exports`: `.` (use-cases, refusals, types), `./contract`, `./gateways` | rules internals, helpers |
| `infra/*` | its `exports`: the store or client factory | queries, SDK objects, mappers |
| A client feature | its `index.ts` (`REACT-ARCH-02`) | every file inside |
| A helper | private to its slice until the extraction rule holds (`MONO-01`, `REACT-ARCH-08`) | |

## 5. Paths through the model

**Success.** screen → client api (Eden) → route (Elysia validates with the contract) → use-case → rules → gateway → store (Drizzle) → row → back as the contract's response → query cache → screen.

**Refusal.** rules return a refusal → use-case returns it → the module's refusal map turns it into a problem with its status → Eden returns the error → the route's error boundary or the form shows it.

**Provider failure.** SDK throws → `errors.ts` translates it into a provider error → the use-case decides: retry, refuse or fail → a problem with 5xx when it fails.

**Contract drift.** The contract is Zod written in the domain; the table's schema is drizzle-zod in infra. A test in `infra/database/test/<c>.contract.test.ts` proves they still match ([Schema First](schema-first.md) § 8, `SCH-09`).

## 6. Using the model

**Draw the instance.** For one request, list each node it touches, as-is and to-be:

| Node | As-is (`file:line`) | To-be (path) | Change |
| --- | --- | --- | --- |

Then list the edges the request adds and every entry and exit point.

**Find the deviations.** A node in the wrong place, an edge the table forbids, a public export no one decided. Each one is a finding with `file:line` and the section of this model it breaks.

**Evolve, one step at a time.**
- Inside the delivery's write paths: a decision for the person at the contract (keep it, a separate issue, or include it); the plan moves it to the target only when a contract row the person decided includes it.
- Outside them: an open item with the staged move, never extra scope.
- A move is staged one capability per step, green before the next (`MONO-10`).

**Check after the build.** Redraw the instance from the diff; every node and edge must match the plan's to-be.

## Sources

- Turborepo, package types and structuring a repository: apps at the end of the graph, `exports` as the entry points.
- Nx, project dependency rules and mastering the project boundaries: dependency rules by type and by scope, enforced by lint.
- Bogard, vertical slice architecture: organize by request, couple inside a slice.
- Garrido de Paz, hexagonal architecture: the domain depends on nothing; ports belong to the application.
- Monorepo com Bun: `MONO-*`.
