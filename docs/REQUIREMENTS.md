# Requirements

Status: draft · Applies to: single app, monorepo

<!-- The versions and compiler options this project runs on. Prefilled with what the tc96 stack guides were checked on; change a row only through a decision record (`decisions/`), and update the guide's row in `stack/README.md` with it. Delete the rows of tools this project does not use. -->

Every version below is pinned exactly in the project: the runtime in
`.bun-version`, a package in the root catalog of a monorepo (`BUN-PKG-06`) or
with `bun add --exact` in a single app.

## Core

The runtime and the language every workspace runs on.

| Tool | Version | Pinned in | Why this floor |
|---|---|---|---|
| Bun | 1.5.0 | `.bun-version` | [stack/typescript/bun.md](stack/typescript/bun.md) § 3 |
| TypeScript | 7.1.2 | root catalog, devDependency | type-fest needs 6 or later ([stack/typescript/type-fest.md](stack/typescript/type-fest.md) § 3) |
| `@types/bun` | 1.5.0 | root catalog, devDependency | matches Bun |

## Compiler options

Every `tsconfig.json` of the project sets these; a workspace adds only what
its kind needs (`"jsx"`, `"lib": ["DOM"]` on a client app).

```json
{
  "compilerOptions": {
    "strict": true,
    "exactOptionalPropertyTypes": true,
    "lib": ["ESNext"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "types": ["bun"],
    "noEmit": true
  }
}
```

| Option | Required by |
|---|---|
| `"strict": true` | every stack guide; `TFEST-01` |
| `"exactOptionalPropertyTypes": true` | `TFEST-01` |
| `"types": ["bun"]`, `"moduleResolution": "bundler"`, `"noEmit": true` | [stack/typescript/bun.md](stack/typescript/bun.md) § 4 |

## Tooling

What checks and gates the code; how each runs is in
[foundations/tooling.md](foundations/tooling.md).

| Tool | Version | Pinned in | Guide |
|---|---|---|---|
| Lefthook | 2.3.3 | root `devDependencies`, `--exact` | [stack/typescript/lefthook.md](stack/typescript/lefthook.md) |

## Stack

The libraries the code is written with. A row here means the library is in
use; its guide says when to reach for it.

| Library | Version | Kind of dependency | Guide |
|---|---|---|---|
| es-toolkit | 1.54.0 | runtime | [stack/typescript/es-toolkit.md](stack/typescript/es-toolkit.md) |
| ts-pattern | 5.9.2 | runtime | [stack/typescript/ts-pattern.md](stack/typescript/ts-pattern.md) |
| type-fest | 6.0.3 | dev (types only) | [stack/typescript/type-fest.md](stack/typescript/type-fest.md) |
| ... | ... | ... | ... |
