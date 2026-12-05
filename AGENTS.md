# AGENTS.md

tc96-mono is the kickoff template of the tc96 factory: a new SaaS is born as a copy of this repository and owns it from then on (`.specs/TEMPLATE.md`, ADR-0007). It is a Bun monorepo, with Bun as runtime and toolkit (ADR-0008): `bun fmt`, `bun test`, `bun run --filter`, `bun build` for the api, `tsc --noEmit` for types, and the upstream `vite` only as the bundler of the admin and the web. Every workspace declares its kind in a `tc96` manifest, and `@tc96/boundaries` proves the dependency rules as tests. The architecture (capabilities, ports and adapters, the boundaries and why) is defined in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md); read it before placing new code. The decisions live in `.specs/` (`TEMPLATE.md`, `adr/`, `features/<ID>/`).

## Layout

```
apps/                         what runs: the deployable apps (kind app; between apps, only `import type`) and the browser suite (ADR-0012)
  api/                        @tc96/api     Elysia, :3001; the composition root (env, db, auth)
  admin/                      @tc96/admin   TanStack Start, :4000; talks to the api through Eden (`type App`)
  web/                        @tc96/web     Astro, :3000; the public site and the auth pages
  playwright/                 @tc96/playwright  runner: the Playwright suite over the three apps (`bun run test:e2e`), outside the gate
packages/
  core/                       kind domain, one family per folder
    users/                    @tc96/users     domain (family users): contract, gateway (ports), rules, use-cases
    tasks/                    @tc96/tasks     domain (family tasks): the organization's tasks, a tenant table (TASKS-01)
    activity/                 @tc96/activity  the append-only trail of what happened to a record, diffFields
    jobs/                     @tc96/jobs      the Postgres job queue: enqueue, claim, retry, purge
  infra/                      kind infra: technical, no business rule
    database/                 @tc96/database       the tables (users, tasks, the six auth tables, activity_events, jobs), the stores that implement the domains' ports, migrations, seeds, createDb, the test db
    env/                      @tc96/env            createEnv and the env shapes
    observability/            @tc96/observability  logging, traces, audit
    helpers/                  @tc96/helpers        pure functions, imported by file (dates, money, CPF/CNPJ, cipher)
    vocabulary/               @tc96/vocabulary     the pt-BR texts of dates and due dates, imported by file
    resend/                   @tc96/resend         the Resend client over fetch
    storage/                  @tc96/storage        the Cloudflare R2 client over Bun.S3Client
    ai/                       @tc96/ai             the model gateway over the AI SDK; ./testing: createMockAi
  auth/                       the auth family, as source
    schemas/                  @tc96/auth-schemas   contract  ./validators, ./env, ./access (isomorphic): the roles and the permission matrix
    config/                   @tc96/auth-config    sdk       . (server): createAuth, authEnv, accessControl, accessRoles
    api/                      @tc96/auth-api       sdk       . (server): the Elysia authPlugin (macros auth, permission)
    actions/                  @tc96/auth-actions   client    . (browser), ./server (server: proxyAuthRequest, fetchSessionUser, loginUrl, safeRedirect)
    hooks/                    @tc96/auth-hooks     client    . (browser): createAuthClient and the React hooks
  ui/                         @tc96/ui      ui (browser): the COSS components, owned as source
  utils/                      @tc96/utils   ui (isomorphic): cn and small helpers
  config/                     @tc96/config  kit: the shared tsconfig, static only
  tooling/                    never imported by app code
    affected-tests/           @tc96/affected-tests  runner: `test:affected`, the tests of the changed workspaces and their dependents
    boundaries/               @tc96/boundaries      runner: the dependency rules; generates bunfig.toml [lint]
    package-checks/           @tc96/package-checks  kit: the manifest reader, the import and platform scans, checkEntries
    test-kit/                 @tc96/test-kit        kit: createPgliteDb, the happy-dom and Testing Library preloads
    template/                 @tc96/template        runner: template:init and template:check
    env-leak-check/           @tc96/env-leak-check  runner: builds admin and web and fails on a server variable in the client bundle
    dev-proxy/                @tc96/dev-proxy       runner: the production host layout on tc96.localhost for local dev
    lint-rules/               @tc96/lint-rules      kit: the oxlint plugin of the repository's own rules
```

The root `package.json` lists `apps/*`, `packages/auth/*`, `packages/config`, `packages/core/*`, `packages/infra/*`, `packages/tooling/*`, `packages/ui` and `packages/utils` in `workspaces`; every `apps/*/package.json` and `packages/**/package.json` must be one of them. There is no `scripts/` folder: repository tooling is a workspace in `packages/tooling/*`.

## Kinds and where new code goes

The kind answers where the code runs and who may import it (`.specs/TEMPLATE.md` section 5):

| Kind | What it is | Example |
| --- | --- | --- |
| `app` | A deployable process: routes, pages, the composition root. | `@tc96/api`, `@tc96/admin`, `@tc96/web` |
| `domain` | The business rules of an entity the api serves: its contract, the ports it needs (`gateway.ts`), its pure rules and its use-cases, gateway as first argument. Knows no table (ADR-0011). | `@tc96/users`, `@tc96/tasks` |
| `infra` | Technical building blocks with no business rule: the database model and the stores that implement the domains' ports, env, observability. | `@tc96/database`, `@tc96/env` |
| `contract` | Isomorphic shapes both sides of the api share: validators, env shapes, on `zod` only. | `@tc96/auth-schemas` |
| `sdk` | A family's code that runs inside the api process. | `@tc96/auth-config`, `@tc96/auth-api` |
| `client` | A family's code that talks to the api over HTTP: browser entries and app-server entries. | `@tc96/auth-actions`, `-hooks`, `-forms` |
| `ui` | Presentation owned as source, imported only by apps. | `@tc96/ui`, `@tc96/utils` |
| `runner` | A process with its own entry point that acts on the repository; nobody imports it. | `@tc96/boundaries`, `@tc96/template` |
| `kit` | Configures or tests; a devDependency of anything that is not tooling. | `@tc96/test-kit`, `@tc96/config` |

The `tc96` field of every workspace `package.json`:

```jsonc
"tc96": {
  "family": "auth",                                     // required, explicit: null for a workspace of no family
  "kind": "client",                                     // one of the nine kinds
  "platform": { ".": "browser", "./server": "server" }, // one per exports entry, required for contract, sdk and client
  "forbidden": ["@tc96/ui"]                             // npm names this workspace never imports, subpaths included
}
```

A platform is declared per `exports` entry, because a client can have a browser entry and a server entry. `@tc96/ui` declares none: its `exports` are wildcards (`./*`) that name no single source file.

| Platform | May not use |
| --- | --- |
| `isomorphic` | `node:*` and unprefixed Node built-ins (`fs`), `bun`, `Bun.*`, `window`, `document`, React |
| `browser` | `node:*` and unprefixed Node built-ins, `bun`, `Bun.*` |
| `server` | `window`, `document`, React |

What each kind may import, as `@tc96/boundaries` enforces it (a closed list; "below in the family" follows from the acyclic graph):

| From ↓ | May import |
| --- | --- |
| `app` | every kind but `app` and `runner`; another app only with a whole `import type` statement (the admin takes `type App` from the api) |
| `domain` | `contract` (ADR-0011: never `infra`, not even a type) |
| `infra` | `infra` below it; `domain` only with `import type`, declared in `devDependencies` (a store implements a domain's port); never `contract`, `sdk`, `client`, `ui` |
| `contract` | no workspace: isomorphic libraries only |
| `sdk` | `contract`, `sdk` below in its family; `infra` only with `import type`, declared in `devDependencies` (the tables come in by injection) |
| `client` | `contract`, `client` below in its family |
| `ui` | `ui` below it; only an `app` (or a `runner`) imports a `ui` (a client gets its UI by injection) |
| `runner` | every kind but `app` and `runner` |
| `kit` | `contract`, `kit` |

And for every workspace:

1. Every package import is declared: a value import in `dependencies` or `peerDependencies`, an `import type` may use `devDependencies` (B3). The declared graph between workspaces is acyclic, in every dependency field, `devDependencies` included (B4).
2. `sdk` and `client` never import each other (B5); no file imports a package of another family, between two non-null families (B6). Families compose in the app, by injection (`createAuth(db, { schema })`).
3. A kit is a devDependency of anything that is not tooling and is imported only from `test/**` (B7); nobody imports or depends on a runner (B8).
4. Every file an entry reaches uses only what its platform allows (B9); nothing imports or declares its `tc96.forbidden` names (B11). The apps forbid with it what belongs to another process: the web and the admin forbid `@tc96/auth-config`, `@tc96/auth-api` and `@tc96/database` (the web `@tc96/observability` too), and the api forbids `@tc96/auth-actions`, `@tc96/auth-hooks` and `@tc96/ui`.
5. A relative import never leaves its workspace: import the other package by its name. Inside the `src/**` of an app, `src/components/**` never imports `src/features/**`, and a top-level feature is reached from outside only through its `index.ts` (B15); its `test/**` may import a feature's private module. B15 does not fence `src/hooks/`, `src/lib/`, `src/utils/` or `src/layouts/` yet, nor features nested under one top-level feature.
6. `test/**` answers to the same import rules, read without its string and template literals (tests quote forbidden imports as fixtures), with three allowances: a kit in `devDependencies`, an sdk test importing the infra it injects (`createTestDb`), and an infra test importing the domain it implements (a store composed with the real use-cases).
7. The root: no Vite+ (`vite-plus`, `@voidzero-dev/*`, a root `vite.config.*`) in any manifest; no `vendor/`; no `file:` tarball in a dependency or an override (B12); no root `[test] preload`, and a DOM preload only in a workspace with a browser entry; no two `test/` files with the same content (a shared helper goes into a kit); in `packages/auth/*`, no dependency that no `src/**` imports (B14); the `[lint]` region of `bunfig.toml` is exactly what `bun run lint:generate` writes (B13).
8. The root catalog (ADR-0010, B16): a third-party dependency declared by two or more workspaces, in any field (peers included), is `"catalog:"` in every one; the top-level `catalog` of the root `package.json` is the only catalog (no `catalogs`, no `catalog:<name>`), holds exact versions only, and every entry is used by a workspace or by a root `overrides`; no workspace declares `catalog`, `catalogs`, `overrides` or `resolutions`, and the root declares no dependency field; `bun.lock` resolves each catalog package to exactly one version, the catalog's (an entry only an optional peer uses may be absent).

The runner reads an `.astro` file by its frontmatter only, and no config file (`vite.config.ts`, `astro.config.mjs`, `drizzle.config.ts`); its README lists the known limits.

Where new code goes:

1. A route, a page, a screen, or the wiring of the process? The app (`apps/<app>`, in its `features/<capability>/`, the same folder name in every app). It stays there until a second consumer appears. In a client app (`docs/ARCHITECTURE.md`, section 7):
   - the router's file (`src/pages/` in the web, `src/routes/` in the admin) only mounts a document layout and a feature page;
   - a screen is one page per state in `features/<capability>/pages/` (`tasks-page`, `task-single-page`, `tasks-empty-page`, `task-error-page`), each wrapping a layout;
   - a layout draws the frame and provides its store by context (created when it mounts, never a module-level store), knows no capability, and lives in `src/layouts/`, or in `@tc96/ui` once a second app uses it;
   - a hook that knows no capability goes to `src/hooks/`;
   - fixed values go to `src/config/constants.ts`; in the admin, a capability's words go to its own `features/<capability>/vocabulary.ts`, beside its `index.ts` and kept out of it (exported as `<capability>Vocabulary`, `tasksVocabulary`), and only the words the layouts and features share (the shell, the navigation, the access-denied content) stay in `src/config/vocabulary.ts`; the web keeps all its words in `src/config/vocabulary.ts` for now; any other static configuration goes to `src/config/<what-it-configures>.ts`; the environment stays in `src/env.ts`.
2. A visual component, a style helper shared by the apps? A `ui` (`@tc96/ui`; `@tc96/utils` for isomorphic helpers). A family never imports it: it receives the components by injection.
3. A process of its own, run in CI or on a dev machine, never in an app? A `runner` in `packages/tooling/<name>`. The one exception is the browser suite, `apps/playwright`, which drives the three apps from outside (ADR-0012).
4. Only configures or tests? A `kit`: `packages/config` if static, `packages/tooling/<name>` if generic.
5. Technical, with no business rule (a client, env, logging), a table, or the SQL behind a domain's port? `infra` in `packages/infra/<name>`; every table lives in `@tc96/database` (`src/schemas`), the persistence model, and every store in its `src/stores/`.
6. The rules of an entity the api serves? A `domain` in `packages/core/<entity>` (ADR-0011): its contract in `src/contract.ts`, the ports it needs in `src/gateway.ts`, its pure rules in `src/rules.ts` and what it does in `src/use-cases.ts`.
7. A capability that spans the api and its clients (as auth)? A family in `packages/<family>/*`, by responsibility: shapes both sides share go to its `contract`; what runs inside the api process to an `sdk`; what talks to the api over HTTP to a `client` (entry `.` in the browser, `./server` in an app's server; React state in `hooks`, injected UI in `forms`).
8. Used by one package only? It stays there, and moves when a second consumer appears (`FSD-PLACE-01`).

Placement details:

- Extend an existing package before creating one: a new package needs a responsibility of its own. In auth, `config` composes Better Auth and its env (`createAuth`, `authEnv`), and `api` adapts it to Elysia (plugin, macro, Problem Details); `hooks` holds React state, and a call to the Better Auth client goes through an action in `actions` first. The same goes for tooling: a new mode of an existing runner, or a new entry of an existing kit, before a new workspace.
- In `@tc96/auth-schemas`, `./validators`, `./env` and `./access` import only `zod`; a new validator joins `./validators` in a domain-named file. A new kind of shape gets its own entry, with its platform.
- An entry's public export list is pinned in the package's `test/entries.test.ts` (a call of `checkEntries` of `@tc96/package-checks`): change the source, that list and the package README together.
- A barrel re-exports with `export * from './<file>'`, never `export { x } from './<file>'`: Bun can drop the module behind a named re-export from a bundle, and `checkEntries` fails when an export comes out `undefined`.
- Files are named by their domain (`FSD-NAME-01`): never `types.ts` or `helpers.ts`.
- Third-party libraries are `dependencies` at the exact versions the repository pins, one hoisted copy each (`linker = "hoisted"`); the auth workspaces have no peers.
- A third-party dependency declared by two or more workspaces comes from the root `catalog` (ADR-0010, B16): each workspace writes `"<name>": "catalog:"`, peers included, and the exact version lives only in the root `catalog`. A dependency of a single workspace keeps its exact version in its own `package.json`, and moves to the catalog when a second workspace declares it. The catalog aligns declarations, not resolutions: when `bun.lock` shows a second version of a catalog package, add a root `overrides` entry `"<name>": "catalog:"` (as `vite`), never one per entry up front. Nothing here is published; a family extracted to a package is published only with `bun publish` or `bun pm pack`, which write the catalog version in place of `catalog:`. The root `package.json` declares no dependency field (B16): it holds `catalog` and `overrides` only.
- A peer is only for what the consumer provides, and is declared like every other field: `catalog:` when the dependency is shared, the exact version otherwise. The peers today are `react`, `react-dom` and `@base-ui/react` of `@tc96/ui`; `react` and `react-dom` of `@tc96/test-kit`; and the optional peers of `@tc96/database` (`peerDependenciesMeta`): `@electric-sql/pglite` (`catalog:`) for `./testing` and `drizzle-seed` (`0.3.1`, declared by that workspace only) for `./seeds`.
- A new domain package `packages/core/<name>` is its own family, named after its folder (`@tc96/users` is family `users`). It may import only the `contract` of its own family and isomorphic libraries (`zod`); it never imports infra (ADR-0011) nor another family's package (B6), so two domains compose in the app, by injection. Its use-cases take the gateway first (`updateUser(users, input)`), and a use-case that writes opens its transaction through the gateway; its tests run on an in-memory gateway (`test/memory-gateway.ts` of `@tc96/users`), never on a database.
- A domain's port is implemented in `@tc96/database/stores` (`createUserStore(db)`, `createTaskStore(db)`), which imports the domain's types only (`import type`, `devDependencies`). The store selects the public columns by name, `satisfies Record<keyof User, PgColumn>`, so the typecheck fails when they drift from the contract; it holds the SQL, the `for update` locks and, for a tenant table, `withOrganization`. Its tests compose it with the domain's real use-cases on PGlite (`test/stores/`).
- Test helpers for an infra service live in that infra package's `./testing` entry, as `createTestDb` of `@tc96/database/testing`; `@tc96/test-kit` holds only generic helpers that know no workspace (PGlite, the DOM preloads). A consumer that runs a helper on PGlite also declares `@electric-sql/pglite` in its `devDependencies`.
- A one-off process that opens the database (a demo seed, a backfill) is a `runner` in `packages/tooling/<name>`: it is the composition root of its own process, so it calls `createDb` with the URL of its own `.env` (`packages/tooling/<name>/.env`, from a committed `.env.example`), may use the domain contracts, and keeps tests that need a database out of `test:tooling` or on PGlite. The development seed stays `db:seed` of `@tc96/database`.
- A Better Auth call goes through an action of `@tc96/auth-actions` that receives the client as an argument (`AuthClient`); the hook in `@tc96/auth-hooks` creates the client and passes it down.
- No `paths` aliases in tsconfig: extend `@tc96/config/tsconfig.base.json`, or `tsconfig.react.json` for React.
- A new package: create the workspace in its folder, write its `tc96` manifest, declare what it imports, run `bun install` and `bun run lint:generate`, and add `test/entries.test.ts` if it is a `contract`, `sdk` or `client`.
- New behaviour in a family starts with a feature under `.specs/features/<ID>/` (`spec.md` and `tasks.md`).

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

- `bun run template:init <scope>` starts a project from a clone: it renames `@tc96/` to `@<scope>/` everywhere but `.specs/**`, `CHANGELOG.md`, `.tc96-template.json`, `bun.lock` and the runner's own source; runs `bun install` and `bun run lint:generate`; copies the four `.env.example` files without overwriting a `.env`, with a random `BETTER_AUTH_SECRET` in place of the public placeholder; and runs `docker compose up -d --wait db` and `bun run db:migrate` (skip them with `--skip-db`). It is idempotent with the same scope, and a failing step names itself and lists what is still to run. The database, its user and the compose names stay `tc96`.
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

- `packages/infra/database` is the persistence model. Each table lives in `src/schemas`, with no Zod and no driver (export `@tc96/database/schemas`, only `drizzle-orm` and `drizzle-orm/pg-core`): `createAuth` takes the tables by injection, and the stores of `src/stores` (export `@tc96/database/stores`) query them.
- A domain package keeps its contract in `src/contract.ts`, and only there: the Zod schemas of every door, written by hand (ADR-0011), each with its type inferred by `z.infer` beside it. No `types.ts` and no hand-written type. The business rules (trim, length, format) live there. The response schema decides which columns leave, and the store selects exactly its keys. Two tests keep the contract and the table together: the domain's `test/public-fields.test.ts` pins the public fields, and `@tc96/database`'s `test/contracts.test.ts` fails when a response key is no column, has another type or nullability, or when the table gains a column the contract has not decided on.
- Importing `@tc96/database` opens nothing: it exports `createDb(url)`, and only an app's composition root calls it, with the URL from its own env, and hands the database to the stores (`createUserStore(db)`). No domain package ever sees the `db`. Tests build a PGlite database from the real migrations with `createTestDb()` of `@tc96/database/testing`.
- drizzle-kit owns the migrations: `bun run db:generate` writes `drizzle/` from `src/schemas`, `bun run db:migrate` applies it (`bun --bun drizzle-kit migrate`, through postgres.js). `bun run db:seed` empties the tables and writes development data with drizzle-seed (`src/seeds`, export `@tc96/database/seeds`); it refuses `NODE_ENV=production`, the default. `test/drift.test.ts` fails when `src/schemas` changed without `db:generate`.
- Tenant isolation: a table owned by an organization is declared with `tenantTable` from `@tc96/database/tenancy` (adds `organizationId`, its index and the RLS policy), needs a custom migration with `FORCE ROW LEVEL SECURITY`, and is read and written through `withOrganization(db, organizationId, run)`, which its store opens (the domain never knows). The store keeps filtering by `organizationId` too: RLS is the second line. The api connects as a role that is neither the owner nor a superuser (`tc96_api`, member of `tc96_app`). `test/tenancy.test.ts` fails for a table with no `organization_id` or no policy unless the table is in its allowlist with a reason; the package README has the steps and the roles.
- Deploy runs the migrations before the api, once, from the `@tc96/database` image (`packages/infra/database/Dockerfile`, the `migrate` service in `docker-compose.yml`); the api starts only when it succeeds. Never apply migrations from the api's process.
- Migrations only go forward. Do not write rollback (down) SQL by hand: drizzle-kit does not generate it and the migrator does not track it. To undo a change, change the schema and generate a new migration that reverts it. Ship a breaking change in expand/contract steps (add the new shape, backfill, move the readers, then drop the old one).

## Auth

- `createAuth(db, { schema, secret, baseURL, trustedOrigins })` of `@tc96/auth-config` builds Better Auth on the drizzle adapter; the api's composition root (`apps/api/src/index.ts`) calls it with `schema` (`import * as schema from '@tc96/database/schemas'`) and the keys of `authEnv` (`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_URL`), which `apps/api/src/env.ts` spreads into `createEnv`. Its user is the `users` row (`usePlural`, `generateId: 'serial'`), and its tables (`sessions`, `accounts`, `verifications`, `organizations`, `members`, `invitations`; the organization plugin is on, without teams) are plain drizzle tables in `@tc96/database/src/schemas/auth.ts`. Customizing one is editing it there and running `db:generate`; never `npx auth generate` or `auth migrate`. Better Auth answers ids as strings: convert with `Number()`.
- The api serves it on `/api/auth/*` with `authPlugin(auth)` of `@tc96/auth-api`, used in `app.ts` and in each module with a protected route; a route opts into a session with `{ auth: true }` (without one it answers 401 Problem Details), or into a permission with `{ permission: { resource, action } }` (AUTHZ-01: also 403 Problem Details, with a machine-readable `reason`, without an active organization or when the role in it lacks the action; its `resolve` adds `organizationId`, the active organization as a number, which every query of the route filters by; the users routes ask for `user:<action>`). The roles (`owner`, `admin`, `member`) and what each may do live only in `@tc96/auth-schemas/access`; `createAuth` turns them into Better Auth's access control by default, with `creatorRole: 'owner'` and `allowUserToCreateOrganization: true`, and a new session activates the user's oldest organization where its role manages something, else its oldest one (`createdAt`, then `id`). `packages/auth/schemas/test/access-single-source.test.ts` fails on a role written in code (a literal in any quote, or an object key; comments stripped) anywhere else in `src/**`, unless the file is in its allowlist with a reason. `users` is identity across tenants: the permission is the role in the active organization, and the users routes reach only its members (`@tc96/users` takes `organizationId`; a user outside it answers 404, never 403); `DELETE /users/:id` removes the membership, never the user, and refuses the last owner and the caller itself (409). `PATCH /users/:id` changes the name only: its body has no email (422 for one, AUTHZ-01 gap L3b), since the row is shared by every organization of the user; only the person changes their own email, through Better Auth's verified `changeEmail` (enabled by #71). A user with no organization gets 403 on `/users` (the admin shows the `reason` as a page).
- The web (`apps/web/src/features/auth`) renders the `Login6`, `Signup6`, `ForgotPassword6` and `ResetPassword6` blocks of `@tc96/ui/blocks/auth/*` on `/sign-in`, `/sign-up`, `/forgot-password` and `/reset-password`; the first three and `ResetPassword6` are installed with `@tc96/cli` (`components.json` at the root), and `ForgotPassword6` is written here until tc96-ui ships it (gblsmlo/tc96-ui#505). Each page validates the block's values with `@tc96/auth-schemas/validators` (`lib/auth-field-errors.ts`) and calls the framework-free actions of `@tc96/auth-actions` (`signInWithEmail`, `signUpWithEmail`, `requestPasswordReset`, `resetPassword`) on `lib/auth-client.ts`, the `createAuthClient` of `@tc96/auth-hooks`; validation, messages and actions come from the auth family, never from the app. No auth page reads or writes a `?redirect=`: sign-in and sign-up render `SessionCheck` while `useRedirectSignedIn(authClient, adminHome)` is true, and only that hook leaves for the admin's home (`lib/admin-home.ts`), once the session store sees the new session; the page never navigates on success, so there is one navigation (#93). A sign-up that needs email verification shows `CheckEmail` and never navigates. `/reset-password` takes `?token=` in an effect and drops it from the address bar. Every auth page sends `no-referrer` (`layouts/auth-layout.astro`, pinned by `test/web-hygiene.test.ts`). No page renders a form in the build's HTML, so a submit before hydration can never be a native `GET` with the password in the URL. `src/env.ts` is the only file of `src/**` that reads `import.meta.env.PUBLIC_*` (`test/env-boundary.test.ts` fails on any other).
- The admin (`apps/admin`) adopts the session in `src/features/auth`, and every private route lives under `routes/_authed/`, whose layout `_authed/route.tsx` reads the session in `beforeLoad` (the server function `getSessionFn`, `fetchSessionUser` on the api's `GET /me` with the visitor's cookie) and passes it to `requireSession`, which redirects to `loginUrl(WEB_URL)` without a user; the page asked for never rides in the URL: `getSessionFn` keeps it in the admin's own cookie, named by the required `RETURN_TO_COOKIE_NAME` (each project sets its own; `template:init` does not rename it) (`HttpOnly`, `SameSite=Lax`, ten minutes, `features/auth/lib/return-to.ts`), and the admin's home (`routes/_authed/index.tsx`) reads it once through `takeReturnToFn` (`safeRedirect` again, then the cookie is dropped) and goes back there. A new private page goes under `routes/_authed/`, in the folder form (`<capability>/index.tsx` for the list, `<capability>/$id.tsx` for one, a folder's layout in its `route.tsx`, never a dotted name such as `tasks.index.tsx`); a public one stays outside it. `createApiClient` forwards the visitor's cookie, and sign-out is the server function `signOutFn`, which ends the session on the api with the visitor's headers (`signOutOnApi`, through `proxyAuthRequest`) and relays the cleared `Set-Cookie`, then `redirectTo(signInUrl)`: the admin has no `/api/auth/*` route, and the api's CORS admits the web only. In each feature of the admin, `server/` holds the server functions, the browser's only door to the admin's server, which validate their input and set the response headers; `api/` holds the plain functions that call `apps/api` (Eden or `fetch`), which a server function calls and the browser never does. The page kept is made absolute on the configured `ADMIN_URL`, never on the request's `Host`. `test/routes.test.ts` fails for a page route outside `routes/_authed/` and for a route file in the flat form. `API_URL`, `WEB_URL`, `ADMIN_URL` and `RETURN_TO_COOKIE_NAME` are read by `serverEnv()` (`src/server/env.ts`, a `createServerOnlyFn`), only inside server handlers, so they never reach the browser bundle.
- Every route of the api requires a session (`{ auth: true }` or a `permission`), except `/api/auth/*`, `GET /health` and the CORS preflight: `apps/api/test/route-inventory.test.ts` fails for a new route that does not declare it, until it joins that list with a reason. The macro answers 401 before validating the body, query and params, but after parsing: a malformed body still answers 400. On subdomains, the api's `AUTH_COOKIE_DOMAIN` (the parent domain) shares the session cookie with the admin, and `ADMIN_URL` puts the admin in Better Auth's `trustedOrigins` (`authOptionsFrom` in `apps/api/src/auth-options.ts`).
- A form that is not auth follows `/form-example` (`apps/web/src/features/form-example`), the reference example: one Zod schema in a domain-named file with its values type from `z.infer`, TanStack Form validating through it (Standard Schema) at form level and per field, and the `@tc96/ui` components imported by the app.
- `@tc96/auth-schemas/env` holds `authClientEnv` (`PUBLIC_API_URL`, `PUBLIC_ADMIN_URL`, http(s) URLs only), the env a client app exposes to the browser, validated by the web in `src/env.ts`; no client declares `@tc96/auth-config`. The web declares `zod`, the runtime of the validators the forms import.

## Environment variables

- One `.env` per deployable app (`apps/<app>/.env`), plus `packages/infra/database/.env` for drizzle-kit and the seed, never one at the root. Bun reads `.env` files from the cwd, and `bun run --filter` sets the cwd to the workspace, so a root `.env` is never loaded. Do not use `--env-file=../../.env`.
- `bun run template:init <scope>` copies the `.env.example` files once (or copy them by hand); the api needs Postgres (`docker compose up -d --wait db`). The compose `api` service reads `BETTER_AUTH_SECRET` from `apps/api/.env` (`env_file`), so compose needs that file and no secret is committed.
- Bun's precedence, last wins: `.env` → `.env.{NODE_ENV}` → `.env.local` → the shell. Without `NODE_ENV`, Bun picks `.env.development`. `NODE_ENV` only selects a file when it comes from the shell.
- Committed: `.env.example` (template) and `.env.test` (test values). Ignored: `.env`, `.env.local`, `.env.*.local`. No `.env.production`: production gets its config from the platform, which wins over every file. The images exclude all `.env*` files.
- `bun test` sets `NODE_ENV=test` and loads `.env` → `.env.test` → `.env.test.local`. Tests must not depend on a developer's `.env`: pass an explicit `source` to `createEnv`, and put fixed values in `.env.test`.
- `bun run` does not pass `.env` to child processes that run on Node: the admin gets its `.env` from Nitro, and `drizzle-kit` gets nothing. Use `bun --bun drizzle-kit …` when it needs `DATABASE_URL`.
- Read variables through `createEnv` from `@tc96/env`, validated once at the app boundary (for example `apps/api/src/env.ts`), not with raw `process.env` in the code.

## Tests

- Where each test lives and what it proves, layer by layer, is defined in [`docs/TESTING.md`](docs/TESTING.md). What must be true, scenario by scenario (area → feature → scenario, each with its proof), lives in `test-cases/<area>/<feature>.md`; its README lists the scoped command of each layer: `bun test ./test/<file>.test.ts` (always with `./`: a bare word matches by substring) and, in `apps/playwright`, `bun --bun playwright test src/e2e/<capability>/` (the folder ends in `/`) or `--grep @<tag>`, listed first with `--list`. The domain's tests run with no database, on an in-memory gateway that records its calls; the stores are tested on PGlite under the domain's real use-cases.
- `bun run test` runs `bun test` in every workspace outside `packages/tooling/*` (`apps/playwright` included: its `test/` proves the suite's own wiring, never a browser); `bun run test:tooling` in `packages/tooling/*`, including the boundaries rules over the real repository. From a package root, `bun test`. One package: `bun run --filter '@tc96/<name>' test`. Only what a change touches: `bun run test:affected` (the changed workspaces, their dependents and, without theirs, the workspaces whose tests read the whole repository, against `main` or `--base <ref>`; a root document alone tests nothing; never `bun test --changed` across workspaces, whose import graph misses an import by package name); it does not replace `bun run check`. One test: `bun test -t "<name>"` or `bun test <path>`.
- `bun test` reads the `bunfig.toml` of the directory it runs from, so the DOM reaches only the workspaces that render: `hooks`, `forms` and the web (its auth pages, `apps/web/test/auth-pages.test.tsx`) preload `@tc96/test-kit/happy-dom` and `@tc96/test-kit/testing-library` from their own `bunfig.toml`; an app declares no platform, so `@tc96/boundaries` allows it. The packages without a browser entry test without a DOM.
- The rules of hooks have no linter while Bun has no `bun lint` (ADR-0009): the `@tc96/test-kit/testing-library` preload calls `configure({ reactStrictMode: true })`, so every `render` and `renderHook` of `hooks`, `forms` and the web runs under `<StrictMode>` (each component renders twice, each effect runs setup, cleanup, setup), so an impure render or an effect without a matching cleanup runs twice, and fails a test that asserts on its external effect (the exact call count, the listeners left, what was written); a test that does not assert on it still passes. `test/strict-mode.test.tsx` in both packages proves the wrapper is on. An effect that touches an external system cancels or undoes it in its cleanup (as `useRedirectSignedIn` does), and its test asserts on that system. Opt a call out with `reactStrictMode: false` only with a comment that says why. A Hook after an early return, a missing effect dependency, and every hook of the admin and of the web outside its auth pages (which have no render tests) are still caught only in review. A web test waits one task (`setTimeout(…, 0)`) before it counts the redirects of `useRedirectSignedIn`.
- `bun test` checks no types: `bun run typecheck` (`tsc --noEmit` in every workspace; the web runs `astro sync` first, so `.astro` files are not type-checked) is a separate step.
- After moving files, changing imports or a `package.json`, run `bun run test:tooling`, and `bun run lint:generate` when a manifest or a dependency changed.
- The browser suite is `bun run test:e2e` (`@tc96/playwright` in `apps/playwright`: Playwright under Bun, `bun --bun playwright test`, on the database `tc96_e2e` and the ports 3200, 3201 and 3202; its README has the steps). It is not part of `bun run check`; CI runs it only on demand (`.github/workflows/e2e.yml`: `workflow_dispatch` or the `e2e` label). A spec is `src/e2e/**/*.e2e.ts`, never `*.spec.ts` (which `bun test` collects), tagged (`@smoke`, `@auth`), with a unique email per test and its data removed through the fixtures (`cleanupUser`), never raw SQL.
- Fix any format, type or test error until `bun run check` is green, and add or update tests for the code you change, even if nobody asked.

## Commands and PRs

- `bun run check` is the gate, and CI (`.github/workflows/check.yml`) runs it after `bun install --frozen-lockfile` on every pull request and on push to `main`, with the Bun of `packageManager` (`bun@1.4.4`, also in the three Dockerfiles): `format:check` (`bun fmt --check`), `typecheck`, `test`, `test:tooling`.
- `bun run format` (`bun fmt`) fixes the formatting. Code, comments and this file are in English; the README and `.specs/` are in pt-BR.
- `bun run lint:generate` regenerates the `[lint]` region of `bunfig.toml`; `bun run template:init <scope>` and `bun run template:check` are the template's.
- PR title format: `[<project_name>] <Title>` (for example `[admin] Rename web to admin`). Run `bun run check` before committing.
