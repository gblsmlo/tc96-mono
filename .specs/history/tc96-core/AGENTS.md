# AGENTS.md

Bun monorepo: the backend single source of truth (SSOT) of the tc96 factory. Each published package goes to npm as `@tc96/core-<domain>-<responsibility>` and is consumed as a dependency by the projects built from the factory (tc96-mono, lemind-mono), never as a local copy (ADR-0001). Every workspace declares a family, a kind and the platform of each entry in a `tc96` manifest (ADR-0006), and the tooling reads that manifest: nothing lists a package by hand. Toolchain: Bun's native tooling (ADR-0004), Bun 1.4.4 pinned in `packageManager`: `bun fmt`, `bun test`, `tsc`, `bun build` plus `tsc` for the published artifacts, and no third-party linter (the boundary rules are tests). The design is in `.specs/ARCHITECTURE.md`; the decisions in `.specs/adr/` (ADR-0005 the facade, ADR-0006 kinds, manifest and tooling).

## Layout

```
packages/
  auth/                     the auth family, released in lockstep under one tag core-auth-vX.Y.Z (ADR-0003)
    schemas/                @tc96/core-auth-schemas   core    ./tables, ./validators (isomorphic)
    config/                 @tc96/core-auth-config    sdk     . (server): createAuth, authEnv
    api/                    @tc96/core-auth-api       sdk     . (server): the Elysia authPlugin
    actions/                @tc96/core-auth-actions   client  . (browser), ./server (server: proxyAuthRequest, fetchSessionUser, loginUrl)
    hooks/                  @tc96/core-auth-hooks     client  . (browser): the React hooks
    forms/                  @tc96/core-auth-forms     client  . (browser): SignInForm, SignUpForm, the consumer's UI injected
    testing/                @tc96/core-auth-testing   kit     private: the fixture schema, its migrations, createFixtureDb
  core-server/              @tc96/core-server         sdk     . (server): the facade, export * of config and api (ADR-0005)
  config/                   @tc96/config              kit     private: the shared tsconfig, static only
  tooling/                  private, never published
    boundaries/             @tc96/boundaries          runner  the dependency rules of ADR-0006; generates bunfig.toml [lint]
    package-checks/         @tc96/package-checks      kit     the manifest reader, the import and platform scans, checkPackedTarball, checkEntries
    test-kit/               @tc96/test-kit            kit     createPgliteDb, the happy-dom and Testing Library preloads
    release/                @tc96/release             runner  the release of a family, its registry derived from the manifests
    consumer-check/         @tc96/consumer-check      runner  the home of CORE-02, no code yet
.specs/                     roadmap, architecture, ADRs and feature specs
```

The root lists `packages/config`, `packages/auth/*`, `packages/core-server` and `packages/tooling/*` in `workspaces`; every `packages/**/package.json` must be one of them (`@tc96/boundaries` fails otherwise). The root `package.json` is private and has no dependencies. There is no `scripts/` folder: tooling is a workspace in `packages/tooling/*`, and `@tc96/boundaries` fails if `scripts/` comes back.

## Kinds and where new code goes

The kind answers one question: where does this code run, relative to the consumer's api?

| Kind | What it is | Published |
| --- | --- | --- |
| `core` | The domain contract, no I/O: tables (schema factories), validators, error types. Both sides of the api import it. | yes |
| `sdk` | What the consumer's api embeds in its own process: Better Auth over the `db`, the Elysia plugin, the facade. | yes |
| `client` | What talks to the api over HTTP, outside its process: actions over a Better Auth client, React hooks, forms, and the handlers an app server uses to proxy `/api/auth/*`. | yes |
| `runner` | A process with its own entry point that acts on the repository (release, boundaries, consumer check). | never |
| `kit` | A library or config that only configures, tests or packs. | never |

The platform is declared per `exports` entry, because a client can have a browser entry and a server entry:

| Platform | May not use | `bun build --target` |
| --- | --- | --- |
| `isomorphic` | `node:*` and unprefixed Node built-ins (`fs`), `bun`, `Bun.*`, `window`, `document`, React | `browser` |
| `browser` | `node:*` and unprefixed Node built-ins, `bun`, `Bun.*` | `browser` |
| `server` | `window`, `document`, React | `node` |

The `tc96` field of every workspace `package.json`:

```jsonc
"tc96": {
  "family": "auth",                  // required, explicit: null for generic tooling and for the facade
  "kind": "client",                  // core | sdk | client | runner | kit
  "platform": { ".": "browser", "./server": "server" }, // published only: one per exports entry, no more, no less
  "facade": ["auth"],                // only on a published sdk with family null: the families it re-exports
  "forbidden": ["@tc96/ui"]          // npm names this workspace never imports, subpaths included
}
```

What a `src/**` of each kind may import (matrix 3.1 of `.specs/ARCHITECTURE.md`):

| from ↓ / to → | core | sdk | client | kit | runner |
| --- | --- | --- | --- | --- | --- |
| core | yes, below in the family | no | no | no | no |
| sdk | yes | yes, below in the family (the facade: only sdk, no code of its own) | no | no | no |
| client | yes | no | yes, below in the family | no | no |
| kit | yes | no | no | yes | no |
| runner | yes | yes | yes | yes | no |

1. `test/**` of a published package may import a kit, declared in `devDependencies`. No kit or runner is ever in `dependencies` or `peerDependencies` of a published package (the pack test proves it).
2. Nobody imports a runner, nor depends on one.
3. The edges are the declared dependencies: a package import in `src/**` must be in `dependencies` or `peerDependencies` (an `import type` may use a `devDependency`), and the graph of `dependencies` and `peerDependencies` between workspaces is acyclic. Below in the family follows from it.
4. sdk and client never import each other; what both need goes down to the family's core.
5. No `src/**` imports a package of another family. Families compose in the consumer, by injection (`authSchema({ users })`, `createAuth(db, …)`); opening an edge between families takes a new ADR.
6. Nobody imports a facade (`tc96.facade`): it sits at the top of the graph.
7. Every workspace declares `tc96.family` explicitly.

Where new code goes:

1. A page, layout, shell or visual component? Not tc96-core: it goes to tc96-ui or to the consumer.
2. A process of its own, run in CI or on a dev machine, never in the consumer's app? A **runner** in `packages/tooling/<name>`.
3. Only configures, tests or packs, never published? A **kit**: `packages/config` if static, `packages/tooling/<name>` if generic, `packages/<family>/testing` if it belongs to a family.
4. A domain contract without I/O (table, validator, error type) that both sides of the api use? The family's **core**, one entry per segment.
5. Runs inside the consumer's api process (Better Auth, Elysia, the `db`)? The family's **sdk**; it joins the facade `@tc96/core-server` only if it belongs to the auth family.
6. Talks to the api over HTTP? The family's **client**: in the browser, entry `.`; in an app's server, entry `./server`. React goes in `hooks` (state) or `forms` (injected UI).
7. Used by one package only? It stays there, and moves to a core or a kit when a second consumer appears (`FSD-PLACE-01`).

Placement details (from the desk test of CORE-04, 2026-11-14):

- Extend an existing package before creating one: a new package needs a responsibility of its own (ADR-0003), or peers no existing package should carry. In auth, `config` composes Better Auth and its env (`createAuth`, `authEnv`), and `api` adapts it to Elysia (plugins, macros, Problem Details); `hooks` holds React state, and a call to the Better Auth client goes through an action in `actions` first. The same goes for tooling: a new mode of an existing runner (for example `@tc96/release`) or a new entry of an existing kit (for example `@tc96/test-kit`) before a new workspace.
- In `schemas`, `./tables` imports only `drizzle-orm` (and its subpaths) and `./validators` only `zod`; a new validator joins `./validators` in a domain-named file. A new segment (a new kind of contract) gets its own entry.
- An entry's public export list is pinned in its `test/entries.test.ts` (and its `exports` in `test/pack.test.ts`): change the source, that list and this file together.
- Any library the consumer must hold a single copy of (`drizzle-orm`, `better-auth`, `elysia`, `zod`, `react`, `@tanstack/react-form`) is a peer, never a `dependency` (see "Published packages").
- New behaviour in a published package starts with a feature under `.specs/features/<ID>/` (`spec.md` and `tasks.md`); a change inside an existing feature's scope follows that feature's spec.

A new package: create the workspace under its family's folder (or `packages/tooling/`), write its `tc96` manifest, declare what it imports, run `bun install` and `bun run lint:generate`, and add `test/pack.test.ts` and `test/entries.test.ts` if it is published. A new family enters the release registry by its manifests alone.

## The rules as tests

`@tc96/boundaries` (`bun packages/tooling/boundaries/src/cli.ts`, also inside `bun run test:tooling`) checks, from the manifests: B1 the manifest (fields, values, a platform per entry, a published package has `exports` and a family or a facade, kits and runners are private); the matrix and rules 1 to 7; the platform of each entry over every file it reaches; that the facade only re-exports sdk packages of its families with no code of its own; `tc96.forbidden` in `src/**` (`forms`: never `@tc96/ui`, `@base-ui/react` or `lucide-react`); the root without Vite+ and without `scripts/`; every `packages/**/package.json` listed as a workspace; no two `test/` files with the same content (a shared helper belongs in a kit); the root `bunfig.toml` with no `[test] preload`, and no DOM preload in a published package with no browser entry; and that the `[[lint.overrides]]` of `bunfig.toml [lint]` are exactly what `--write-lint` generates. `test/**` answers only to the kit, runner and facade rules, because tests quote forbidden imports as fixtures. The reading is the source text, so a type-only import counts.

The region of `bunfig.toml [lint]` between the markers is generated (`bun run lint:generate`) for the future `bun lint` (canary only today): never edit it by hand. Run `bun run lint:generate`, `bun run test:tooling` and `bun run test` after changing imports or a `package.json`.

## Published packages

- Public API only through the barrel of each entry and the closed `exports` map (`FSD-API-01`): `src/index.ts` for `.`, `src/<segment>/index.ts` for an entry per folder (`schemas`), or a sibling file (`actions`: `src/server.ts` for `./server`). Nobody imports an internal file of another package.
- A barrel re-exports with `export * from './<file>'`, never `export { x } from './<file>'`: with `sideEffects: false`, `bun build` emits an invalid bundle for a named re-export (names exported with no declaration; measured with Bun 1.3.14 on 2026-11-07).
- Files are named by their domain (`FSD-NAME-01`): never `types.ts`, `utils.ts` or `helpers.ts`.
- `drizzle-orm`, `better-auth`, `elysia`, `zod`, `react` and `@tanstack/react-form` are `peerDependencies` of the package that needs them, never `dependencies`: the consumer owns the single copy (`linker = "hoisted"` in `bunfig.toml` keeps one copy here too).
- No `paths` aliases in tsconfig: a published package resolves its imports like any npm consumer does. Extend `@tc96/config/tsconfig.base.json`, or `tsconfig.react.json` for the React packages.
- The auth family imports downward (ADR-0003): `forms → hooks → actions → schemas` on the client and `api → config → schemas` on the server. `@tc96/core-server` re-exports `config` and `api` only: `schemas` stays a direct dependency of the consumer's database, the client packages stay with its web. `actions` exports ten values from `.` and `proxyAuthRequest`, `fetchSessionUser` and `loginUrl` from `./server`; `loginUrl` is in both, as a copy in each bundle.
- `bun run build` builds every `@tc96/core-auth-*` package and then `@tc96/core-server`, in dependency order (a package resolves its siblings through their `exports`, which point at `dist/`): `bun build` writes one ESM bundle per entry, with the `--target` of the entry's platform and every dependency external, and `tsc -p tsconfig.build.json --emitDeclarationOnly` writes the `.d.ts`. `actions` runs one `bun build` per entry. `forms` builds with `NODE_ENV=production`, so the bundle calls `react/jsx-runtime`, never `jsxDEV`. `dist/` is gitignored, and `files` ships only `dist` and `README.md`. A published README describes the package, never the work that produced it.
- Each published package has `test/pack.test.ts`, one call of `checkPackedTarball` (from `@tc96/package-checks`) with its literal `exports`, runtime dependency names and peers: it builds, packs with `bun pm pack`, and checks the tarball's files, manifest, each `workspace:*` written as the sibling's version, no relative import in `dist/`, no kit or runner shipped, and the production JSX runtime when `jsx` is set. And `test/entries.test.ts`, one call of `checkEntries` with, per entry, what its source may import, its public API, what its bundle imports and a fixture the check refuses: it also checks the entry's platform and that `scripts.build` targets it.
- Each pack test deletes and rebuilds its package's `dist/`, which the siblings resolve: never run the family's pack tests with `--parallel` (the root scripts run them in dependency order). `bun pm pack` reads a sibling's version from `bun.lock`, and `bun install` (even `--force` or `--lockfile-only`) keeps the old one: regenerate `bun.lock` after a lockstep version bump (`rm bun.lock && bun install`).

## Tests

- `bun run test` runs `bun test` in every workspace outside `packages/tooling/*` (the published packages and the auth kit); `bun run test:tooling` in `packages/tooling/*`. From a package root, `bun test`. One package: `bun run --filter '<npm name>' test`. One test: `bun test -t "<name>"` or `bun test ./test/<file>.test.ts`.
- A test that needs a database runs on PGlite in memory: `createPgliteDb({ schema, migrationsFolder })` from `@tc96/test-kit/pglite`. `config` and `api` use `createFixtureDb()` from `@tc96/core-auth-testing/db` (the fixture schema and migrations of the family). `schemas` generates those migrations (`bun run db:generate` writes into `packages/auth/testing/drizzle`) and its tests read them by path, never importing the kit, which depends on `schemas`.
- `bun test` reads the `bunfig.toml` of the directory it runs from, so the DOM reaches only the packages that render: `hooks` and `forms` preload `@tc96/test-kit/happy-dom` and `@tc96/test-kit/testing-library` from their own `bunfig.toml`. The others test without a DOM, and their `test/no-dom.test.ts` proves it.
- `bun test` checks no types: `bun run typecheck` (`tsc --noEmit` in every workspace) is a separate step.
- Fix any format, type or test error until `bun run check` is green, and add or update tests for the code you change, even if nobody asked.

## Commands

- `bun run check` is the gate (CI runs it after `bun install --frozen-lockfile`): `build`, `format:check` (`bun fmt --check`), `typecheck`, `test`, `test:tooling`.
- `bun run format` (`bun fmt`, configured in `bunfig.toml [fmt]`: single quotes, no semicolons, width 120) fixes the formatting. Code, comments and this file are in English.
- `bun run lint:generate` regenerates the `[lint]` region of `bunfig.toml` from the manifests. There is no `lint` script: `bun lint` exists only in Bun's canary.
- `bun run pack:check` runs the pack tests alone; `bun run release:check` is `check` plus `pack:check`.
- `bun run release` (`bun packages/tooling/release/src/cli.ts auth`) creates the GitHub release `core-auth-vX.Y.Z` after every gate (lockstep version, not a prerelease, `bun.lock` carrying it, a clean `main` equal to `origin/main`, no tag, release or npm version yet); `bun run release -- --dry-run` only prints the `gh release create` command. The runner also has `--list <family>` (the members in publish order), `--verify-tag <tag>` and `--parse-tag <tag>`, which `.github/workflows/publish.yml` uses to publish the family. Never publish from a laptop; the `npm-release` skill drives the whole flow.
- Run `bun install` from the root after adding a dependency. A version shared by more than one package lives in the root `catalog`, declared as `"catalog:"`. Add one to a single package with `bun add <dep> --filter <npm name>`.
- No `.env` at the root. A package that reads an env file keeps `.env.example` and `.env.test` beside it.

## PR instructions

- Title format: `[<package>] <Title>` (for example `[auth-schemas] Add the authSchema factory`).
- Run `bun run check` before committing, and `bun run lint:generate` when a manifest or a dependency changed.

## Specs

- `.specs/ROADMAP.md`: the phases of the factory and the open gaps for the owner.
- `.specs/ARCHITECTURE.md`: the kinds, the matrix, the manifest, the layout and the decision tree this file summarizes.
- `.specs/adr/`: the lasting decisions (0001 npm dependencies, 0002 tables as a factory the consumer adopts, 0003 auth as a family of packages by responsibility, 0004 Bun's native toolchain with the rules as tests, 0005 `@tc96/core-server` as the facade of the server side, 0006 kinds, manifest and tooling).
- `.specs/features/<ID>/`: one folder per feature with `spec.md` and `tasks.md` (CORE-01 the server side of auth, CORE-02 the consumer check, CORE-03 the client side of auth, CORE-04 the monorepo architecture). Read the spec and the tasks of the feature before touching its packages.
