---
title: type-fest
kind: guide
description: "What type-fest is, what it owns in a project, which version this guide targets and the compiler options it requires, how it is set up from the catalog, where its API is, and the TFEST-* rules: the required tsconfig, type-only imports, and Except over Omit. Read before writing a utility type by hand, adding type-fest to a workspace, or changing exactOptionalPropertyTypes."
version: 1.0.0
origin: tc96-claude
local-changes: []
defines: [TFEST]
aliases:
  - utility types
  - Except
  - SetOptional
  - Simplify
  - exactOptionalPropertyTypes
docs: https://github.com/sindresorhus/type-fest
mcp: none
---

# type-fest

## Contents

1. Definition
2. Responsibility
3. Version line
4. Setup
5. Where to look up the API
6. What this guide keeps
7. Rules (`TFEST-*`)
8. Sources

## 1. Definition

type-fest is a collection of TypeScript utility types (`Except`,
`SetOptional`, `SetRequired`, `Simplify`, `Merge`, `PartialDeep`, and many
more). It contains only declarations: nothing of it exists at runtime.

## 2. Responsibility

What type-fest owns in a project:

- The utility types the TypeScript standard library lacks, or has in a looser
  form (`Except` beside `Omit`).

What type-fest does not own:

- Values and functions: [es-toolkit](es-toolkit.md) for helpers; ts-extras
  is not used.
- Types derived from a schema: `z.infer` and the schema's own types
  ([Schema First](../../foundations/schema-first.md)).
- Types of the domain (ids, money, `Result`): the shell (`ARCH-13`).

## 3. Version line

Written for type-fest 6 (checked on 6.0.3 with TypeScript 7.1.2, 2026-12-20).
Its README requires TypeScript 6 or later, ES modules, `"strict": true` and
`"exactOptionalPropertyTypes": true`, and says that turning the last one off
is not supported. Its `package.json` declares `engines.node >=22` and no
dependencies.

## 4. Setup

**tsconfig.** The compiler options of the project's `REQUIREMENTS.md`, which
include what type-fest needs (`TFEST-01`):

```json
{
  "compilerOptions": {
    "strict": true,
    "exactOptionalPropertyTypes": true
  }
}
```

**Catalog.** A monorepo declares the version once in the root catalog
(`BUN-PKG-06`), and each workspace that uses it takes it as a devDependency,
since only the type checker reads it (`TFEST-02`):

```json
{
  "workspaces": {
    "packages": ["apps/*", "packages/*", "packages/core/*", "packages/infra/*"],
    "catalog": { "type-fest": "6.0.3" }
  }
}
```

```json
{ "devDependencies": { "type-fest": "catalog:" } }
```

A single app runs `bun add -d --exact type-fest`.

## 5. Where to look up the API

- The README lists every type with a link to its declaration:
  [github.com/sindresorhus/type-fest](https://github.com/sindresorhus/type-fest).
  It shows the development version; the published version's docs are on the
  npm page.
- type-fest has no MCP server configured in this plugin (`mcp: none`).

## 6. What this guide keeps

No skill applies type-fest, so its rules stay here (`KNOW-14`). Each rule
carries its kind: **[decision]** the project picks one valid option;
**[trap]** a failure that is silent or shows only with real data.

## 7. Rules (`TFEST-*`)

- **`TFEST-01`** [trap] A workspace that imports type-fest has TypeScript 6
  or later and `"exactOptionalPropertyTypes": true` in its `tsconfig.json`.
  Why: with the option off, `SetOptional<User, 'email'>` accepts
  `{ email: undefined }` without an error, so an optional field and a field
  set to `undefined` look the same to the type checker.
- **`TFEST-02`** [decision] type-fest is imported with `import type` and is
  a devDependency. A package published to a registry whose emitted `.d.ts`
  names a type-fest type lists it in `dependencies` instead.
- **`TFEST-03`** [trap] Remove keys from an object type with `Except`, not
  `Omit`. Why: `Omit<User, 'idd'>` accepts a key the type does not have, so a
  typo or a renamed field removes nothing and compiles; `Except` refuses it.
- **`TFEST-04`** [decision] A utility type that type-fest provides is
  imported from it, not written again in `packages/helpers` or the shell.

## 8. Sources

- [type-fest README](https://github.com/sindresorhus/type-fest): the
  requirements of § 3 and the list of types.
- Checked on 2026-12-20 with type-fest 6.0.3 and TypeScript 7.1.2:
  `{ email: undefined }` against `SetOptional<…, 'email'>` fails with
  `exactOptionalPropertyTypes` on (`TS2375`) and passes with it off;
  `Except<U, 'idd'>` fails (`TS2344`) where `Omit<U, 'idd'>` passes.
