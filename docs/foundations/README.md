# Foundations

The disciplines this project follows, kept inside the repository so an agent
needs nothing outside it. A foundation says what a rule means and why; the
maps in `docs/` say where this project applies it. A foundation names no tool:
how a tool applies it is in [`../stack/`](../stack/README.md).

Every file in this folder but this one was copied from tc96-claude when the
project was created. From then on it is this project's own: change it as the
project learns, following [README.md](../README.md), "Changing a
foundation".

## In force

<!-- Delete the rows, and the files, this project does not follow. "Local changes": none, or the decision records that changed it. -->

| Foundation | File | Rule IDs | Version | Applies when | Local changes |
|---|---|---|---|---|---|
| Feature Architecture | [feature-architecture.md](feature-architecture.md) | `ARCH-*`, `ARCH-APP-*` | 1.0.1 | always | none |
| Feature Architecture, example | [feature-architecture-example.md](feature-architecture-example.md) | — | 1.0.1 | always | none |
| Feature Architecture Mental Model | [feature-architecture-mental-model.md](feature-architecture-mental-model.md) | — | 1.0.1 | always | none |
| Data Flow | [data-flow.md](data-flow.md) | `DF-*` | 1.1.1 | always | none |
| Data Flow, monorepo | [data-flow-monorepo.md](data-flow-monorepo.md) | `DF-MONO-*` | 1.0.1 | the contract lives in a package and the service is an API app of the same monorepo | none |
| Data Flow, BFF | [data-flow-bff.md](data-flow-bff.md) | `DF-BFF-*` | 1.0.1 | a client app's own server is the browser's only door to the API | none |
| Schema First | [schema-first.md](schema-first.md) | `SCH-*` | 1.0.5 | always | none |
| Testing | [testing.md](testing.md) | `TEST-*` | 1.1.0 | always | none |
| Tooling | [tooling.md](tooling.md) | `TOOL-*` | 1.2.0 | always | none |
| Accessibility | [accessibility.md](accessibility.md) | `A11Y-*` | 1.0.0 | the project has a user interface | none |
| Performance | [performance.md](performance.md) | `PERF-*` | 1.0.0 | always | none |
| Documentation | [../README.md](../README.md) | `DOC-*` | 1.1.0 | always | none |
| Writing | [writing.md](writing.md) | `WRITE-*` | 1.0.0 | always | none |

Words used across them: [glossary.md](glossary.md).

## Where each one came from

Each file's frontmatter carries `version`, `origin` (`tc96-claude`) and
`local-changes`. What changed in each version, and what a project must change
to follow it, is in the file's own "History" or "Versions" section. To compare
this project's copy with a newer tc96-claude, diff the file against
`plugins/tc96/docs/foundations/` there and record what you take.

## What is not here

Some foundations cite documents that were not copied: the tc96 references
"Monorepo com Bun" (`MONO-*`), "Fronteira do BFF" (`BFF-*`), "Arquitetura por
capacidade: decisões e divergências", the tool notes (Drizzle, Elysia, Zod,
TanStack) and the tc96 skills. Their rule IDs stay as citations; a link to
them was turned into plain text. When this project needs one, copy it into
`stack/` or `foundations/` and link it.
