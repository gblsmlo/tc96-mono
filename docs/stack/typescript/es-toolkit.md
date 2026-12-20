---
title: es-toolkit
kind: guide
description: "What es-toolkit is, what it owns in a project, which version this guide targets, how it is set up from the catalog, where its API is, and the ESTK-* rules: es-toolkit instead of lodash, the root import, moving off lodash through es-toolkit/compat, and no hand-written copy of a helper it has. Read before adding a helper function, importing lodash, or replacing a lodash call."
version: 1.0.0
origin: tc96-claude
local-changes: []
defines: [ESTK]
aliases:
  - lodash
  - utility functions
  - helpers
  - debounce
  - es-toolkit/compat
docs: https://es-toolkit.dev
mcp: none
---

# es-toolkit

## Contents

1. Definition
2. Responsibility
3. Version line
4. Setup
5. Where to look up the API
6. What this guide keeps
7. Rules (`ESTK-*`)
8. Sources

## 1. Definition

es-toolkit is a utility library for JavaScript and TypeScript: array, object,
string, function, promise and predicate helpers (`chunk`, `groupBy`, `pick`,
`debounce`, `isEqual`, `Semaphore`). Its root entry has its own, stricter
behavior; `es-toolkit/compat` reproduces lodash's behavior, path strings
included.

## 2. Responsibility

What es-toolkit owns in a project:

- Generic helpers with no business meaning, the ones `packages/helpers`
  would otherwise hold.

What es-toolkit does not own:

- Utility types: [type-fest](type-fest.md).
- Branching on a union: [ts-pattern](ts-pattern.md).
- Validation of outside input: the schema
  ([Schema First](../../foundations/schema-first.md)).
- A helper that knows a capability: it belongs to that capability
  (`ARCH-13`).

## 3. Version line

Written for es-toolkit 1 (checked on 1.54.0 with Bun 1.5.0, 2026-12-20). The
package declares `"sideEffects": false` and no dependencies.

## 4. Setup

A monorepo declares the version once in the root catalog (`BUN-PKG-06`):

```json
{
  "workspaces": {
    "packages": ["apps/*", "packages/*", "packages/core/*", "packages/infra/*"],
    "catalog": { "es-toolkit": "1.54.0" }
  }
}
```

Each workspace that calls it takes it as a runtime dependency:

```json
{ "dependencies": { "es-toolkit": "catalog:" } }
```

A single app runs `bun add --exact es-toolkit`.

## 5. Where to look up the API

- The docs: [es-toolkit.dev](https://es-toolkit.dev), with one page per
  function and its compatibility with lodash.
- es-toolkit has no MCP server configured in this plugin (`mcp: none`).

## 6. What this guide keeps

No skill applies es-toolkit, so its rules stay here (`KNOW-14`). Each rule
carries its kind: **[decision]** the project picks one valid option;
**[trap]** a failure that is silent or shows only with real data.

## 7. Rules (`ESTK-*`)

- **`ESTK-01`** [decision] New code takes generic helpers from es-toolkit; a
  pull request that adds `lodash`, `underscore` or `ramda` states in its body
  why es-toolkit does not serve.
- **`ESTK-02`** [decision] Import from the root entry
  (`import { debounce } from 'es-toolkit'`), not from a subpath. The root is
  tree-shaken: a bundle of `debounce` alone was 533 bytes from the root,
  against 74,399 bytes for `{ debounce } from 'lodash'`.
- **`ESTK-03`** [trap] Code moving off lodash first changes its import to
  `es-toolkit/compat`, then moves one function at a time to the root entry,
  each with a test of the inputs it really receives. Why: root functions
  differ from lodash at runtime: `chunk(list, 0)` throws where lodash returns
  `[]`; `omit` and `pick` ignore a path string (`'a.b'`) that lodash follows;
  `groupBy` takes a function, not a property name.
- **`ESTK-04`** [decision] A helper es-toolkit provides is not written again
  in `packages/helpers`; that package holds only what es-toolkit lacks.

## 8. Sources

- [es-toolkit docs](https://es-toolkit.dev) and
  [repository](https://github.com/toss/es-toolkit).
- Checked on 2026-12-20 with es-toolkit 1.54.0, lodash 4 and Bun 1.5.0: the
  behaviors of `ESTK-03` side by side for the root entry, `es-toolkit/compat`
  and lodash; the bundle sizes of `ESTK-02` with
  `bun build --minify --target=browser` (812 bytes from `es-toolkit/compat`).
