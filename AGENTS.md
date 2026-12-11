# AGENTS.md

Kickoff template of the tc96 factory: a Bun monorepo. Every workspace declares its kind in a `tc96` manifest, and the import rules between workspaces live in `.oxlintrc.json` and run with `bun run lint`.

## Commands

```sh
bun install
bun run dev                  # or dev:api, dev:admin, dev:web
bun run typecheck
bun run lint                 # oxlint and knip
bun run format               # bun fmt; Markdown, JSON, YAML and TOML are hand-formatted
bun run test:affected        # tests affected against main
bun run check                # format:check, typecheck, lint, test, test:tooling
```

## Rules

- Read `docs/ARCHITECTURE.md` before placing new code.
- Name files by their domain, never `types.ts` or `helpers.ts`.
- A barrel re-exports with `export * from './<file>'`, never `export { x } from './<file>'`.
- In a client app, a file importing a server-only entry (`@tc96/*/server`) is named `*.server.ts`, outside barrels.
- A workspace imports another only by its package name, never by a relative path into the other's folder.
- An internal package ships its source: `exports` maps each entry to a file under `src/`, with no build step.
- No `paths` aliases in tsconfig: extend `@tc96/config/tsconfig.base.json`, or `tsconfig.react.json` for React.
- The dependency graph between workspaces has no cycle, `devDependencies` included.
- Every workspace tags itself in its `tc96` manifest: `kind`, `family` (`null` outside one) and, for an entry that runs
  only in the browser or only on the server, `platform`; a new dependency must be one its tags allow.
- A dependency used by two or more workspaces comes from the root `catalog` (see `docs/PACKAGES.md`).
- `bun run lint` runs `oxlint && knip`; a new workspace's name goes by hand into the lists of `.oxlintrc.json`.
- JSDoc on the declaration (module, function, type), in business words: what it does, for whom, what it refuses.
- No `//` between members of a type, and no comment, JSDoc included, repeating a name or type
  (`/** Title of the element. */` on `title`).
- A `//` inside a body is only for the non-obvious: a workaround, an order that matters.
- No rule IDs, ADR numbers or spec IDs in a comment; rewrite a comment that breaks this when you touch its file.
- `CHANGELOG.md` and `.tc96-template.json` are written by the owner at release; an agent never edits them and
  states what a project must port in the pull request instead.
- `.specs/` is local planning and never committed; new behaviour lands with its scenarios in `test-cases/`.
- Code, comments and this file in English; `README.md` and `docs/` in pt-BR.
- While working, run only the tests in scope of the change ([TESTING, section 8](docs/TESTING.md#8-o-que-rodar));
  run `bun run check` before a pull request.
- PR title: `[<project_name>] <Title>`.

## Docs

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): repository map, kinds, `tc96` manifest, where new code goes, feature anatomy.
- [`docs/ENV.md`](docs/ENV.md): where each `.env` lives, how it is created, precedence, how code reads it.
- [`docs/TESTING.md`](docs/TESTING.md): where each test lives, what each layer proves, what to run.
- [`docs/CI.md`](docs/CI.md): what CI proves and when; `bun run ci:local --base origin/main` runs its plan.
- [`docs/PACKAGES.md`](docs/PACKAGES.md): a new package, pinned entries, catalog, peers, `--filter`.
- [`docs/TEMPLATE.md`](docs/TEMPLATE.md): `template:init`, `template:check`, `CHANGELOG.md`, `.tc96-template.json`.
- [`.oxlintrc.json`](.oxlintrc.json): the import rules between workspaces, one override per kind folder.
- [`packages/infra/database/README.md`](packages/infra/database/README.md): tenant table, roles, migrations, seed, deploy.
- [`test-cases/`](test-cases/README.md): the scenarios and their proofs.
- Skills: `/tc96:arch-monorepo` (across workspaces), `/tc96:arch-app` (inside one app), `/tc96:react-structure` (inside `features/<capability>/`); where they name files differently, the repository wins.

## Scoped instructions

Read the one for the folder you are changing.

- [apps/api](apps/api/AGENTS.md)
- [apps/admin](apps/admin/AGENTS.md)
- [apps/web](apps/web/AGENTS.md)
- [apps/playwright](apps/playwright/AGENTS.md)
- [packages/core](packages/core/AGENTS.md)
- [packages/infra](packages/infra/AGENTS.md)
- [packages/auth](packages/auth/AGENTS.md)
- [packages/ui](packages/ui/AGENTS.md)
- [packages/tooling](packages/tooling/AGENTS.md)
