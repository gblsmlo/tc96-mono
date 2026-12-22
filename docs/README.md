---
title: Documentation
kind: foundation
version: 1.1.0
description: "The index of a project's docs: kinds of doc, the foundations and stack guides, the layout of a single app and of a monorepo, and the DOC-* rules (Status line, precedence, adding a doc, changing a foundation). Read first, to find a doc or to add one."
origin: tc96-claude
local-changes: []
defines: DOC
aliases:
  - docs index
  - docs README
---
# Documentation

## Contents

1. Kinds of doc
2. Rules (`DOC-*`)
3. Precedence
4. Adding a doc
5. Changing a foundation
6. Index of foundations and stack guides
7. Layout
8. History

`AGENTS.md` stays short (about 100 lines) and works as the table of contents;
`docs/` is the system of record (`DOC-01`). Everything an agent needs is inside
this repository. Three kinds of doc, kept apart:

- **Foundations** (`foundations/`) say what a rule means and why, for any
  stack. Maps cite them by rule ID.
- **Stack guides** (`stack/`) say how one tool applies a foundation.
- **Maps** (the other files) say where this project applies each rule, and
  hold its registries.

## 1. Kinds of doc

| Kind | Where | Says | Header |
|---|---|---|---|
| Foundation | `docs/foundations/` | what a rule means and why, for any stack | frontmatter: `version`, `origin`, `local-changes` |
| Stack guide | `docs/stack/` | how one tool applies a foundation | frontmatter: `version`, `origin`, `local-changes` |
| Map | `/ARCHITECTURE.md`, `docs/*.md` | where a project applies each rule, and its registries | `Status:` and `Applies to:` |
| Capability | `docs/capabilities/<c>.md` (monorepo) | what one capability owns, exports and reaches | `Status:` and `Applies to:` |
| Spec | `docs/specs/` | what one feature must do, and its proof | `Status:` and its capability |
| Decision record | `docs/decisions/` | one decision, its context and what it rules out | `Status:` and `Date:` |
| Index | `README.md`, `index.md` of a folder | where things are | none |

## 2. Rules (`DOC-*`)

- **`DOC-01`** The repository is the system of record. A decision taken in a
  chat, a call or another tool lands here as Markdown; what an agent cannot
  find in the repository does not exist for it.
- **`DOC-02`** Every map, capability and spec starts with `Status:` and
  `Applies to:`. Status of a map or capability: draft, verified (matches the
  code) or outdated. Status of a spec: planned, active or shipped.
- **`DOC-03`** A project can hold more than one architecture. `Applies to:` and
  the matrix in `index.md` tell which doc governs a decision.
- **`DOC-04`** A rule is defined once, in its foundation. A map cites it by ID
  (`DF-06`) and never restates it.
- **`DOC-05`** `AGENTS.md` points to docs; it never copies their content.
- **`DOC-06`** Leave out what the code already says (file layout, signatures)
  and anything secret.
- **`DOC-07`** Every link is relative and points to a file in this repository,
  or to a public page outside it. A link to another private repository or a
  local path is a finding.
- **`DOC-08`** A registry row missing for something alive in the code is a
  finding, the same as a wrong row.

## 3. Precedence

When two docs disagree, the more specific wins: a capability doc over a map, a
map over a guide, a spec over its capability doc for the feature it covers. A
foundation wins over a map on what it defines. Then fix the loser in the same
change.

## 4. Adding a doc

1. A map goes at the root of `docs/`; a capability as `capabilities/<c>.md`; a
   foundation in `foundations/`; a stack guide in `stack/<tool>/`.
2. Give it the header its kind needs (§ 1) and write it by [writing.md](foundations/writing.md).
3. Add or change its row in the matrix of `index.md`, in every
   column it applies to, and its line in the index of § 6 or § 7.

## 5. Changing a foundation

A foundation in a project is that project's own copy; it may change.

1. Write a decision record in `decisions/`: what
   changes, why, and what the code must change to follow it.
2. Change the foundation, bump its `version` (patch: wording; minor: a new
   rule; major: a rule changes meaning or is removed) and list the decision in
   `local-changes`.
3. Update its row in `foundations/README.md`, "In force", and add an entry to
   the foundation's own "History" section.
4. Fix the maps that cite a rule that changed.

## 6. Index of foundations and stack guides

Each file's rules are cited by ID; the section that defines a rule is the only
place its text is written.

### Foundations

| File | Covers | Rule IDs |
|---|---|---|
| [foundations/feature-architecture.md](foundations/feature-architecture.md) | capability, feature, vertical, layers, boundaries, scales | `ARCH-*`, `ARCH-APP-*` |
| [foundations/feature-architecture-example.md](foundations/feature-architecture-example.md) | one feature through every layer; the documented folder trees | none |
| [foundations/feature-architecture-mental-model.md](foundations/feature-architecture-mental-model.md) | the node and edge map a request is drawn on | none |
| [foundations/data-flow.md](foundations/data-flow.md) | layers, trust boundary, contract, refusals, reconcile | `DF-*` |
| [foundations/data-flow-monorepo.md](foundations/data-flow-monorepo.md) | contract package, API route, refusal map | `DF-MONO-*` |
| [foundations/data-flow-bff.md](foundations/data-flow-bff.md) | the client's own server as the only door | `DF-BFF-*` |
| [foundations/schema-first.md](foundations/schema-first.md) | kinds of schema, one source, everything derived | `SCH-*` |
| [foundations/testing.md](foundations/testing.md) | levels, choosing one, doubles, scope | `TEST-*` |
| [foundations/tooling.md](foundations/tooling.md) | lint, format and type check at edit, git hooks and CI; coding agents | `TOOL-*` |
| [foundations/accessibility.md](foundations/accessibility.md) | the WCAG 2.2 AA target | `A11Y-*` |
| [foundations/performance.md](foundations/performance.md) | Core Web Vitals, latency percentiles, budgets | `PERF-*` |
| [foundations/writing.md](foundations/writing.md) | frontmatter, stable IDs, self-contained sections, descriptions, errors | `WRITE-*` |
| [foundations/glossary.md](foundations/glossary.md) | the words the docs use | none |

This file is the foundation for documentation itself (`DOC-*`).

### Stack guides

| File | Tool | Covers | Rule IDs |
|---|---|---|---|
| [stack/lint-enforcement.md](stack/lint-enforcement.md) | `bun lint`, Biome, Sheriff | the import checks of Feature Architecture § 13 | none |
| [stack/test-scope.md](stack/test-scope.md) | Bun, Vitest, Biome | scoped local test runs | `TEST-SCOPE-*` |
| [stack/typescript/lefthook.md](stack/typescript/lefthook.md) | Lefthook | git hooks on a Bun project: pre-commit, commit-msg, pre-push, post-merge, and what skips them; its rules are `TOOL-*` | none |
| [stack/typescript/bun.md](stack/typescript/bun.md) | Bun, `bun test` | runtime, packages, build and deploy, and the setup of `bun test`; its test rules are in the skill `bun-test` | `BUN-*` |
| [stack/react/react-feature-folder.md](stack/react/react-feature-folder.md) | React | a client capability folder: barrel, aliases, the route composes | `REACT-ARCH-*` |
| [stack/typescript/tanstack-router.md](stack/typescript/tanstack-router.md) | TanStack Router | routes, navigation, query params as state, loaders; its rules are in the skill `tanstack-router` | none |
| [stack/typescript/es-toolkit.md](stack/typescript/es-toolkit.md) | es-toolkit | generic helpers instead of lodash; moving off lodash | `ESTK-*` |
| [stack/typescript/ts-pattern.md](stack/typescript/ts-pattern.md) | ts-pattern | consuming a closed union (a Result, refusals) with `match().exhaustive()` | `TSP-*` |
| [stack/typescript/type-fest.md](stack/typescript/type-fest.md) | type-fest | utility types and the compiler options they need | `TFEST-*` |

## 7. Layout

### Single app

```
AGENTS.md                  # map: commands, boundaries, pointers into docs/
CLAUDE.md                  # only "@AGENTS.md"
ARCHITECTURE.md            # domains, layers, enforcement, the foundations in force
.claude/settings.json      # denies reading .env files
docs/
├── README.md              # this index
├── index.md               # decision matrix: what you are deciding × architecture → doc
├── BACKEND.md             # server side: entry points, layers, outbound services
├── FRONTEND.md            # client apps: where each layer and each piece of state lives
├── DATA.md                # server-side stores; migrations, retention, backups
├── STORAGE.md             # client-side storage types in use; key registry
├── TESTING.md             # levels in use, by unit; registries
├── STORYBOOK.md           # story groups in use; registries
├── QUALITY_SCORE.md       # scale, dimensions; scoreboard, gaps, history
├── SECURITY.md            # topics in use; registries
├── RELIABILITY.md         # practices in use; registries
├── OPERATIONS.md          # environments, config, deploy, rollback, flags, budgets
├── REQUIREMENTS.md        # versions of the runtime, tools and libraries; compiler options
├── specs/
│   └── _template.md       # one spec per feature: <feature>.md
├── decisions/
│   ├── README.md          # list of decision records
│   └── _template.md       # one record: NNNN-short-title.md
├── runs/
│   └── README.md          # one folder per delivery run: <slug>/
├── foundations/
│   ├── README.md          # foundations in force, versions, origin
│   └── *.md               # the foundations of § 6
└── stack/
    ├── README.md          # tools in use, versions, guides
    └── **/*.md            # the stack guides of § 6
```

### Monorepo, feature-based

Everything in the single app but `BACKEND.md` and `docs/specs/_template.md`, with
its own `AGENTS.md` and `ARCHITECTURE.md`, plus:

```
AGENTS.md                  # the single app's, plus pointers to the files below
ARCHITECTURE.md            # layers, enforcement, the foundations in force; no domains
docs/
├── STRUCTURE.md           # apps, packages, folders
├── specs/
│   └── <c>/               # one folder per capability
│       ├── _template.md
│       └── <slug>/        # one epic
└── capabilities/
    ├── README.md          # catalog and edges between capabilities
    └── <c>.md             # one per capability: data, rules, vertical, doors, reaches, features
```

Execution plans and generated files are not part of this tree: the tools that
write them decide where they go.

## 8. History

Each entry says what changed and what a project must change to follow it.

### 1.1.0

The doc moved from `foundations/documentation.md` to `README.md` and became the
index of `docs/`: § 6 lists the foundations and stack guides, § 7 holds the
layout that the old `docs/README.md` held. No rule changed meaning; §§ 1 to 5
keep their numbers.

#### What a project must change

1. Replace `docs/README.md` with this file and delete
   `foundations/documentation.md`.
2. Point every link to `foundations/documentation.md` at `README.md`, and
   change the row of Documentation in `foundations/README.md`, "In force".
3. Nothing in code.

### 1.0.0

First version: how a project's docs are organized, headed, ranked and changed.
