# Stack

How each tool this project uses applies the [foundations](../foundations/README.md).
A foundation says what a rule means; a guide here says how one tool meets it.
Every guide here was copied from tc96-claude when the project was created.
Delete the guides of tools this project does not use, and add one when a tool
comes in.

## Tools in use

<!-- One row per tool that shapes how code is written or checked. "Guide": the file here, or — when none is needed. -->

| Tool | Version | Used for | Guide |
|---|---|---|---|
| ... | ... | ... | ... |

## Guides

| Guide | Tool | Applies | Version |
|---|---|---|---|
| [lint-enforcement.md](lint-enforcement.md) | bun lint, Biome, Sheriff | boundaries of [feature-architecture.md § 13](../foundations/feature-architecture.md#13-enforcement) | 1.0.0 |
| [test-scope.md](test-scope.md) | Bun, Vitest, Biome | scoped local runs, `TEST-08` | 1.0.0 |
| [typescript/bun.md](typescript/bun.md) | Bun, `bun test` | runtime, packages, build and deploy, `BUN-*`; the setup of unit and integration tests, whose rules are in the skill `bun-test` | 2.0.2 |
| [typescript/lefthook.md](typescript/lefthook.md) | Lefthook | git hooks: what each one runs, what skips them, `TOOL-*` | 1.0.1 |
| [react/react-feature-folder.md](react/react-feature-folder.md) | React | a client capability folder, `REACT-ARCH-*` | 1.0.1 |
| [typescript/tanstack-router.md](typescript/tanstack-router.md) | TanStack Router | routes, navigation, query params as state (`STORAGE.md`), loaders; its rules are in the skill `tanstack-router` | 2.0.0 |
| [typescript/es-toolkit.md](typescript/es-toolkit.md) | es-toolkit | generic helpers instead of lodash, `ESTK-*` | 1.0.0 |
| [typescript/ts-pattern.md](typescript/ts-pattern.md) | ts-pattern | a Result and its refusals with `match().exhaustive()`, `TSP-*` | 1.0.0 |
| [typescript/type-fest.md](typescript/type-fest.md) | type-fest | utility types and their compiler options, `TFEST-*` | 1.0.0 |

Each guide's frontmatter carries `origin` and `local-changes`, as the
foundations do ([README.md § 5](../README.md#5-changing-a-foundation)).

## Not included

No guide was copied for end-to-end tests (Playwright) or Storybook: the tc96
plugin documents them as skills, not as guides. `TESTING.md` and
`STORYBOOK.md` hold this project's decisions for them; add a guide here when
one is written.
