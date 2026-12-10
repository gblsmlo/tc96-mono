# AGENTS.md

tc96-mono is the kickoff template of the tc96 factory: a new SaaS is born as a copy of this repository and owns it from then on (`.specs/TEMPLATE.md`, ADR-0007). It is a Bun monorepo, with Bun as runtime and toolkit (ADR-0008): `bun fmt`, `bun test`, `bun run --filter`, `bun build` for the api, `tsc --noEmit` for types, and the upstream `vite` only as the bundler of the admin and the web. Every workspace declares its kind in a `tc96` manifest, and `@tc96/boundaries` proves the dependency rules as tests. The architecture (capabilities, ports and adapters, the boundaries and why) is defined in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md); read it before placing new code. The decisions live in `.specs/` (`TEMPLATE.md`, `adr/`, `features/<ID>/`).

## Architecture

[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) is the single source of the architecture: the map of the repository, the nine kinds, the `tc96` manifest, the platforms and what each kind may import, where new code goes, the inside of a domain, a store and an app, and the feature anatomy every client app follows (`features/auth` is the reference). This file does not repeat it; read it before placing new code. What each boundary rule refuses, word for word (B1 to B16), is in [`packages/tooling/boundaries/README.md`](packages/tooling/boundaries/README.md).

- A decision across workspaces (which capability, where a feature lands, a new capability, two capabilities connected): `/tc96:arch-monorepo`.
- A decision inside one app (where a route, a page, a hook or the api client goes): `/tc96:arch-app`.
- Where a file goes inside `features/<capability>/`: [section 7.3](docs/ARCHITECTURE.md#73-a-feature-de-cliente-a-anatomia-de-auth) and [section 4.1](docs/ARCHITECTURE.md#41-onde-vai-um-código-novo). The skill is `/tc96:react-structure`.
- What a domain package may import: [section 4](docs/ARCHITECTURE.md#4-kinds-e-direção-das-dependências) and the [boundaries README](packages/tooling/boundaries/README.md).
- Where those skills name files differently from this repository, the repository wins ([section 1.1](docs/ARCHITECTURE.md#11-os-nomes-das-skills-e-os-deste-repositório)).

## Packages and dependencies

- A new package: create the workspace in its folder, write its `tc96` manifest, declare what it imports, run `bun install` and `bun run lint:generate`, and add `test/entries.test.ts` if it is a `contract`, `sdk` or `client`.
- New behaviour in a family starts with a feature under `.specs/features/<ID>/` (`spec.md` and `tasks.md`).
- An entry's public export list is pinned in the package's `test/entries.test.ts` (a call of `checkEntries` of `@tc96/package-checks`): change the source, that list and the package README together.
- A barrel re-exports with `export * from './<file>'`, never `export { x } from './<file>'`: Bun can drop the module behind a named re-export from a bundle, and `checkEntries` fails when an export comes out `undefined`.
- Files are named by their domain: never `types.ts` or `helpers.ts`.
- No `paths` aliases in tsconfig: extend `@tc96/config/tsconfig.base.json`, or `tsconfig.react.json` for React.
- Third-party libraries are `dependencies` at the exact versions the repository pins, one hoisted copy each (`linker = "hoisted"`); the auth workspaces have no peers.
- A third-party dependency declared by two or more workspaces comes from the root `catalog` (ADR-0010, B16): each workspace writes `"<name>": "catalog:"`, peers included, and the exact version lives only in the root `catalog`; a dependency of a single workspace keeps its exact version in its own `package.json`. The catalog aligns declarations, not resolutions: when `bun.lock` shows a second version of a catalog package, add a root `overrides` entry `"<name>": "catalog:"` (as `vite`), never one per entry up front. The root `package.json` holds `catalog` and `overrides` only. Nothing here is published; a family extracted to a package is published only with `bun publish` or `bun pm pack`, which write the catalog version in place of `catalog:`. The commands are under "Dev environment tips".
- A peer is only for what the consumer provides, and is declared like every other field: `catalog:` when the dependency is shared, the exact version otherwise. The peers today are `react`, `react-dom` and `@base-ui/react` of `@tc96/ui`; `react` and `react-dom` of `@tc96/test-kit`; and the optional peers of `@tc96/database` (`peerDependenciesMeta`): `@electric-sql/pglite` (`catalog:`) for `./testing` and `drizzle-seed` (`0.3.1`, declared by that workspace only) for `./seeds`.

## Comments

- **Prefer JSDoc** (`/** … */`) on the declaration it explains: the module, the exported function, the type, the interface. It states the definition of the feature in business words: what the code does, for whom, what it refuses, and why. A reader understands the purpose without opening the spec.
- **No plain comments between properties.** No `//` line between the members of an object, an interface or a type literal, and no comment that repeats what a name or a type already says. A member that needs explaining gets its own JSDoc; most do not.
- **A `//` inside a function body is for the non-obvious only:** a workaround, an order that matters, the reason the code cannot be simpler.
- **No rule IDs from outside catalogs** in a comment or a JSDoc: `ARCH-04`, `REACT-ARCH-08`, `MONO-03`, `DRZ-ZOD-01`, `FSD-NAME-01` and the like. Those catalogs live outside this repository and change, and the comment goes stale with them. Write the rule itself as a sentence. A decision of this repository may be named by its ADR or spec (`ADR-0011`, `TASKS-01`), because its file stays in `.specs/`.
- A comment that breaks these rules is rewritten when its file is touched for another reason; a change of its own just for comments is not needed.

```ts
/**
 * Changes a member's name, in every organization the user belongs to. The email never changes here: only the person
 * changes it, through Better Auth's verified `changeEmail`, so an operator cannot take over the account.
 */
export const updateUser = (users: UsersGateway, input: UpdateUserInput) => …

export type TaskChanges = {
  // the new title        ← not this: the name already says it
  title?: string
}
```

## The template

- `bun run template:init <scope>` starts a project from a clone: it renames `@tc96/` to `@<scope>/` everywhere but `.specs/**`, `CHANGELOG.md`, `.tc96-template.json`, `bun.lock` and the runner's own source; runs `bun install` and `bun run lint:generate`; prepares the env files ([Env, section 2](docs/ENV.md#2-como-os-arquivos-nascem)); and runs `docker compose up -d --wait db` and `bun run db:migrate` (skip them with `--skip-db`). It is idempotent with the same scope, and a failing step names itself and lists what is still to run. The database, its user and the compose names stay `tc96`.
- `CHANGELOG.md` is the template's: newest first, `## <semver> — <date>`, one line per change, and an `Ação no projeto:` line when a project must port something by hand. The major goes up when a change needs that action, the minor for a new capability, the patch for a fix; bump `.tc96-template.json` with it.
- `.tc96-template.json` (`{ "source": "gblsmlo/tc96-mono", "version": "<semver>" }`) records the template version a project was born from; the project bumps it by hand after porting the entries up to that version.
- `bun run template:check` is the drift check: it compares that version with the template's newest `CHANGELOG.md` (from `--changelog <path or url>`, `TC96_TEMPLATE_CHANGELOG`, or the source's `main` on GitHub through the contents API, authenticated with `GITHUB_TOKEN`, `GH_TOKEN` or the `gh` CLI's token when the template is private; the token is sent to GitHub hosts only) and exits 0 up to date, 1 behind (listing the entries to port), 2 unreadable. It is not part of `bun run check`.
- A generic improvement (auth, tooling, the toolkit, a rule) starts in the template, lands in its `CHANGELOG.md`, and is ported to the live projects; a project-specific change stays in the project. When two or more products in production pay for the same fix twice in a quarter, or a security fix is applied by hand in more than one repository, extract only that family back into a published package (`.specs/TEMPLATE.md` section 6).

## Dev environment tips

- Check the `name` field inside each package's `package.json` (`@tc96/<name>`) before using `--filter`; skip the root one.
- Run `bun install` from the root after adding a dependency. Add one to a single package with `bun add <dep> --filter @tc96/<name>`: when the root `catalog` already lists it, Bun writes `catalog:` by itself.
- When a second workspace starts using a dependency, move it to the catalog: `bun add <dep>@<exact> --catalog` from the new workspace (it writes the exact version to the root `catalog` and `catalog:` to that workspace only), and replace the first workspace's literal version with `catalog:`, or B16 fails; or edit the root `catalog` and both manifests by hand. Then `bun install`. A version bump edits only the root `catalog`; `@types/bun` is bumped together with `packageManager` (and the Bun of the Dockerfiles). `bun install --frozen-lockfile` in CI stops a stale lockfile, not two declarations of one library: B16 does.
- Run everything with `bun run dev`, or one app with `bun run dev:<app>` (`api`, `admin`, `web`).
- Build every app with `bun run build` (parallel), or one with `bun run build:<app>`. Serve a build with `bun run start:<app>` (the web runs `astro preview`).
- The api build is `bun build` on `src/index.ts` into `apps/api/dist`, and `start` and the Dockerfile run `dist/index.js`. The bundle carries its dependencies, so the image holds only `dist/`. The api knows no table and no migration: it opens the connection with `createDb(env.DATABASE_URL)` from `@tc96/database` in `src/index.ts` and calls the domain packages.
- The admin's `dev` and `build` are `bun --bun vite dev --port 4000` and `bun --bun vite build` (upstream `vite`, pinned once in the root `catalog` and forced to one copy by a root `overrides` entry `catalog:`); the web runs the Astro CLI under `bun --bun`. Each app's `build` script calls its tool's own CLI, and its `test/build.test.ts` runs that script and checks the output the app's `start` and Dockerfile depend on.
- Do not write a shared build runner or a per-app `build.ts` wrapper while only one app uses a recipe. Extract one only when two or more apps repeat the same non-trivial flags, and then in its own tooling package, never in `@tc96/config`: `@tc96/config` holds static config only (tsconfig), with no runtime code, dependencies or tests.
- Format is `bun fmt` (`bunfig.toml [fmt]`: single quotes, no semicolons, width 120; Markdown, JSON, YAML and TOML are hand-formatted). There is no lint script: `bun lint` is not in a stable Bun yet, and `bunfig.toml [lint]` carries a region generated from the manifests, ready for it.
- Traces: `docker compose up -d jaeger` and open http://localhost:16686. The api exports spans when `OTEL_EXPORTER_OTLP_ENDPOINT` is set; every log line carries `traceId`/`spanId`, and responses carry `x-trace-id`.

## Database

The model is in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [section 5](docs/ARCHITECTURE.md#5-o-domínio-por-dentro) and [section 6](docs/ARCHITECTURE.md#6-a-infra-por-dentro). Commands are in the package README.

- Tenant table and roles: [Tabela de tenant](packages/infra/database/README.md#tabela-de-tenant) and [Roles](packages/infra/database/README.md#roles).
- Generate, migrate, seed, and no hand-written rollback: [Como uma tabela muda](packages/infra/database/README.md#como-uma-tabela-muda).
- Deploy runs before the api: [Deploy](packages/infra/database/README.md#deploy). The api process does not apply them ([section 6](docs/ARCHITECTURE.md#6-a-infra-por-dentro)).

## Auth

[`docs/AUTH.md`](docs/AUTH.md) is the source of the auth rules. This file does not repeat them.

- Instance and tables: [section 1](docs/AUTH.md#1-instância-e-tabelas).
- Session and permission on a route: [section 2](docs/AUTH.md#2-sessão-e-permissão-na-rota).
- Web pages: [section 3](docs/AUTH.md#3-páginas-da-web).
- Admin session: [section 4](docs/AUTH.md#4-sessão-do-admin).
- Public routes and the inventory: [section 5](docs/AUTH.md#5-rotas-públicas-e-o-inventário).
- A form that is not auth: [section 6](docs/AUTH.md#6-formulário-que-não-é-auth).
- Client env: [section 7](docs/AUTH.md#7-env-do-client).

## Environment variables

[`docs/ENV.md`](docs/ENV.md) is the source of the env rules. This file does not repeat them.

- Where each `.env` lives: [section 1](docs/ENV.md#1-onde-fica-cada-arquivo).
- How the files are created (`env:copy`, `template:init`, compose): [section 2](docs/ENV.md#2-como-os-arquivos-nascem).
- Precedence: [section 3](docs/ENV.md#3-precedência).
- What is committed: [section 4](docs/ENV.md#4-o-que-entra-no-git).
- Tests: [section 5](docs/ENV.md#5-testes).
- Child processes on Node: [section 6](docs/ENV.md#6-processos-no-node).
- Reading through `createEnv`: [section 7](docs/ENV.md#7-como-o-código-lê).

## Tests

[`docs/TESTING.md`](docs/TESTING.md) is the source of the test rules. The scenarios and their proofs are in `test-cases/`.

- Where each test lives: [section 1](docs/TESTING.md#1-onde-cada-teste-mora).
- What each layer proves: [sections 2 to 4](docs/TESTING.md#2-domínio).
- The target of a test: [section 5](docs/TESTING.md#5-alvo-de-um-teste).
- Regression: [section 6](docs/TESTING.md#6-testes-de-regressão).
- Browser specs: [section 7](docs/TESTING.md#7-specs-de-navegador).
- What to run: [section 8](docs/TESTING.md#8-o-que-rodar).
- Checking a proof, and tests for the code you change: [section 9](docs/TESTING.md#9-como-conferir-uma-prova).
- Writing rules: [section 10](docs/TESTING.md#10-regras-de-escrita).

## Commands and PRs

- `bun run check` is the local gate: `format:check` (`bun fmt --check`), `typecheck`, `test`, `test:tooling`. Run it before opening a pull request: CI runs only the affected tests on one.
- What CI proves, when it runs each proof and why (the plan of `.github/workflows/ci.yml`, the `ci-ok` gate, the on-demand e2e workflow, how to add a job, and what is not yet as intended) is in [`docs/CI.md`](docs/CI.md). `bun run ci:local --base origin/main` runs the same plan on a dev machine. CI installs with `bun install --frozen-lockfile` and the Bun of `packageManager` (`bun@1.4.4`, also in the three Dockerfiles).
- `bun run format` (`bun fmt`) fixes the formatting. Code, comments and this file are in English; the README and `.specs/` are in pt-BR.
- `bun run lint:generate` regenerates the `[lint]` region of `bunfig.toml`; `bun run template:init <scope>` and `bun run template:check` are the template's.
- PR title format: `[<project_name>] <Title>` (for example `[admin] Rename web to admin`). Run `bun run check` before committing.
