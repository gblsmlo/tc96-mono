# Architecture

Status: draft · Applies to: ...

<!-- This project's map: where it applies the foundations listed under "Decisions in force". The foundations are defined in docs/foundations/, never here. Not a file listing. -->

Which doc governs which decision: [docs/index.md](docs/index.md). Apps,
packages and folders: [docs/STRUCTURE.md](docs/STRUCTURE.md); capabilities:
[docs/capabilities/README.md](docs/capabilities/README.md).

## Layers

<!-- Who may import whom in this project. Layers, direction and boundaries: Feature Architecture §§ 4–5; workspaces: § 7. The capability catalog replaces a list of domains. -->

## Rule IDs

<!-- Routes each ID to its definition; the rule text is in Feature Architecture § 11. Verification "lint" is the import check of § 13; its rows go to "Enforcement" below. -->

Defined in [Feature Architecture](docs/foundations/feature-architecture.md) § 11.

| ID | Subject | Verification |
|---|---|---|
| `ARCH-01` | Organization by capability; the key of each vertical | review |
| `ARCH-02` | Which capability a feature belongs to, and its place in the vertical | review |
| `ARCH-03` | What counts as a capability, and who decides a new one | review |
| `ARCH-04` | What `core/<c>` imports | lint |
| `ARCH-05` | Where ports are declared, and who wires them | review |
| `ARCH-06` | Writes to another capability's data | review |
| `ARCH-07` | Reads from another capability | review |
| `ARCH-08` | Doors of packages and folders; paths across workspaces | lint |
| `ARCH-09` | What the generic layer imports | lint |
| `ARCH-10` | Where the contract comes from; the drift test | review |
| `ARCH-11` | Who reads the environment | review |
| `ARCH-12` | What a client app imports from the server side | lint |
| `ARCH-13` | What the shell holds | review |
| `ARCH-APP-01` | What an app holds; where business rules live | review |
| `ARCH-APP-02` | How code is grouped inside an app | review |
| `ARCH-APP-03` | What a server feature folder holds and imports | lint |
| `ARCH-APP-04` | The composition root of a server app | review |
| `ARCH-APP-05` | Refusals and the refusal map | review |
| `ARCH-APP-06` | The API client and payload types | typecheck |
| `ARCH-APP-07` | Two client apps and what they share | review |
| `ARCH-APP-08` | Client pages and screen states | review |
| `ARCH-APP-09` | Layouts and their store | review |
| `ARCH-APP-10` | What a client's `config/` holds | review |

## Enforcement

<!-- One row per rule a machine checks. The checks available: Feature Architecture § 13 and docs/stack/lint-enforcement.md. -->

| Rule | Checked by | Command |
|---|---|---|
| ... | ... | ... |

## Decisions in force

<!-- Each foundation the project follows. Keep the rows that apply; versions and local changes: docs/foundations/README.md. -->

| Decision | Doc |
|---|---|
| Capabilities, layers, boundaries, scales | [Feature Architecture](docs/foundations/feature-architecture.md) |
| Data flow: layers, contract, reconcile | [Data Flow](docs/foundations/data-flow.md) |
| Schemas: one source, everything derived | [Schema First](docs/foundations/schema-first.md) |
| Monorepo: contract package, API route, refusal map | [Data Flow, monorepo](docs/foundations/data-flow-monorepo.md) |
| BFF: server functions, queries, mutations | [Data Flow, BFF](docs/foundations/data-flow-bff.md) |
| Test levels | [Testing](docs/foundations/testing.md); this project's: [docs/TESTING.md](docs/TESTING.md) |
| Accessibility target | [Accessibility](docs/foundations/accessibility.md) |
| Performance indicators | [Performance](docs/foundations/performance.md) |
| How docs are written and changed | [Documentation](docs/README.md) |
| Decisions taken since | [docs/decisions/](docs/decisions/README.md) |
