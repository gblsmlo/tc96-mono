# Project structure and organization

Status: draft · Applies to: monorepo, feature-based

<!-- This repository's apps, packages and folders. Workspace types, direction and boundaries: Feature Architecture §§ 5 and 7. The roles of the data flow per unit: Data Flow, monorepo § 1. Record here only what this repository has. -->

Capabilities and the edges between them:
[capabilities/README.md](capabilities/README.md).

## Folder and file conventions

### Top-level folders

<!-- Add a row only for a top-level folder this repository has. -->

Top-level folders organize the repository's code, packages and docs.

| Folder | Holds |
|---|---|
| `apps/` | what deploys: server apps, client apps and tooling apps |
| `packages/` | what is consumed: capabilities, infrastructure and generic packages |
| `docs/` | this repository's maps, decisions, foundations and feature specs (`docs/specs/<c>/`) |

### Top-level files

Top-level files configure the repository, declare its workspaces and tell agents and people where to start.

| File | Holds |
|---|---|
| `AGENTS.md` | commands, conventions and boundaries for agents |
| `CLAUDE.md` | `@AGENTS.md`, so Claude Code reads the same file |
| `ARCHITECTURE.md` | layers, rule IDs, enforcement and decisions in force |
| `package.json` | workspaces, shared scripts and the dependency catalog |

### Apps

<!-- One row per workspace under apps/. Kind: server or client, as Feature Architecture § 8 defines them; tooling is this template's own kind for apps that only exercise or document the others. Delete the optional rows this repository does not have; add a row for any other app (for example apps/worker). -->

Each folder under `apps/` is one deployable or one tool that exercises another app.

| App | Kind | Objective | Used by | Capabilities it exposes | AGENTS.md |
|---|---|---|---|---|---|
| `apps/web` | client | public site: what end users see and do | end users | the capabilities with a public screen | ... |
| `apps/admin` | client | back office: what operators manage | internal operators | the capabilities with a back-office screen | ... |
| `apps/api` | server | business rules and data access over HTTP | `apps/web`, `apps/admin` | all | ... |
| `apps/playwright` (optional) | tooling | end-to-end tests of the whole system | the team and CI | none; it drives `apps/web`, `apps/admin` and `apps/api` | ... |
| `apps/storybook` (optional) | tooling | living catalog of `packages/ui` components | designers and developers | none; it documents `packages/ui` | ... |

Inside a server app: [Feature Architecture § 8.1](foundations/feature-architecture.md#81-server-app-appsapi-appsworker);
the route and its refusal map: [Data Flow, monorepo § 5](foundations/data-flow-monorepo.md#5-the-api-route-and-its-refusal-map).
Inside a client app: [FRONTEND.md](FRONTEND.md).

### Packages

<!-- One row per workspace under packages/, prefilled with the workspaces of Feature Architecture § 7, "Workspace types". Replace <scope> with the repository's scope and <c> with each capability key (one row per capability); delete a generic package this repository does not have. -->

Each folder under `packages/` is one workspace, grouped by the layer it belongs to.

| Package | Path | Type | Objective | Used by | AGENTS.md |
|---|---|---|---|---|---|
| **Domain** | | | | | |
| `@<scope>/shell` | `packages/shell` | shell | what every capability shares: base types and results | every `core-<c>` | ... |
| `@<scope>/core-<c>` | `packages/core/<c>` | capability | the business rules, contract and gateways of `<c>` | the apps that expose `<c>`, other capabilities through its doors | ... |
| **Infrastructure** | | | | | |
| `@<scope>/infra-database` | `packages/infra/database` | store | the stores that persist each capability's data | `apps/api`, the composition root | ... |
| `@<scope>/infra-<provider>` | `packages/infra/<provider>` | provider | the client for one external provider | `apps/api`, the composition root | ... |
| **Generic** | | | | | |
| `@<scope>/env` | `packages/env` | generic | the validated environment | the apps | ... |
| `@<scope>/helpers` | `packages/helpers` | generic | small functions with no business meaning | any app or package | ... |
| `@<scope>/vocabulary` | `packages/vocabulary` | generic | the words and labels the product uses | any app or package | ... |
| `@<scope>/ui` | `packages/ui` | generic | the component kit | `apps/web`, `apps/admin`, `apps/storybook` | ... |

### Folders inside an app or a package

<!-- The governing tree of each scale is Feature Architecture § 17. "Here" is prefilled with the names that § 17, "Where the trees disagree", leaves to the repository, set to the governing tree's choice. Change a cell only where this repository departs, and say why. -->

The folder tree of each scale follows its governing foundation; this table records where the repository departs.

| Folder | Rule (foundation) | This repository |
|---|---|---|
| `apps/` and `packages/` | [§ 7, "The tree"](foundations/feature-architecture.md#the-tree) | as the governing tree |
| `packages/core/<c>` | [§ 7, "A capability package"](foundations/feature-architecture.md#a-capability-package) | as the governing tree |
| server app `src/` | [§ 8.1](foundations/feature-architecture.md#81-server-app-appsapi-appsworker) | capability folder `features/<c>/`; slice files `<c>.routes.ts` and `<c>.refusals.ts`, with the contract in `packages/core/<c>` |
| client app `src/` | [§ 8.2](foundations/feature-architecture.md#82-client-app-appsweb-appsadmin) | data folder `features/<c>/lib/`; router files in `src/pages/` (`src/routes/` with TanStack Router); schemas: the contract from `core`, and a form's own schema; state: the layout's store |
| the rest | [§ 17](foundations/feature-architecture-example.md#17-the-documented-folder-trees) | ... |

## Decisions in force

<!-- Links to the foundations: /ARCHITECTURE.md, "Decisions in force". Add a row only for a decision that is this repository's own. -->

| Decision this repository owns | Where it is recorded |
|---|---|
