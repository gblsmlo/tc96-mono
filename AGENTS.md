# AGENTS.md

Kickoff template of the tc96 factory: a Bun monorepo. Every workspace declares its kind in a `tc96` manifest, and the import rules between workspaces live in `.oxlintrc.json` and run with `bun run lint`.

## Commands

```sh
bun install
bun run dev                  # api, admin, web; or dev:<app>
bun run typecheck
bun run lint                 # bun lint and knip
bun run format               # bun fmt; Markdown, JSON, YAML and TOML are hand-formatted
bun run ci:affected          # tests affected against main
bun run check                # format:check, typecheck, lint, test, test:tooling
```

## Rules

- Read `docs/architecture/overview.md` before placing new code.
- Name files by their domain, never `types.ts` or `helpers.ts`.
- A barrel re-exports with `export * from './<file>'`, never `export { x } from './<file>'`.
- In a client app, a file importing a server-only entry (`@tc96/*/server`) is named `*.server.ts`, outside barrels.
- A workspace imports another only by its package name, never by a relative path into the other's folder.
- An internal package ships its source: `exports` maps each entry to a file under `src/`, with no build step.
- No `paths` aliases in tsconfig: extend `@tc96/config/tsconfig.base.json`, or `tsconfig.react.json` for React.
- The dependency graph between workspaces has no cycle, `devDependencies` included.
- Every workspace tags itself in its `tc96` manifest: `kind`, `family` (`null` outside one) and, for an entry that runs
  only in the browser or only on the server, `platform`; a new dependency must be one its tags allow.
- A dependency used by two or more workspaces comes from the root `catalog` (see `docs/guidelines/packages.md`).
- `bun run lint` runs `bun lint && knip`; a new workspace's name goes by hand into the lists of `.oxlintrc.json`.
- JSDoc on the declaration (module, function, type), in business words: what it does, for whom, what it refuses.
- No `//` between members of a type, and no comment, JSDoc included, repeating a name or type
  (`/** Title of the element. */` on `title`).
- A `//` inside a body is only for the non-obvious: a workaround, an order that matters.
- No rule IDs, ADR numbers or spec IDs in a comment; rewrite a comment that breaks this when you touch its file.
- Code, comments and this file in English; `README.md` and `docs/` in pt-BR, except what tc96 projects.
- PR title: `[<project_name>] <Title>`.

## Boundaries

- Always: while working, run only the tests in scope of the change ([TESTING, section 8](docs/guidelines/testing.md#8-o-que-rodar));
  run `bun run check` before a pull request.
- Always: new behaviour lands with its scenarios in `test-cases/`.
- Never: edit `CHANGELOG.md` or `.tc96-template.json` (the owner's, at release); the pull request states what
  a project must port.
- Never: commit `.specs/` (local planning).

## Which source wins

Higher wins:

1. The person, in the chat.
2. Hooks and permissions.
3. `docs/foundations/`, with its local changes.
4. Stack guides, maps, capability docs, specs: the more specific wins.
5. Skills, agents, the tc96 plugin's guides.
6. Reference material.

## References

- [`docs/index.md`](docs/index.md): docs index and ADR status.
- [`docs/architecture/overview.md`](docs/architecture/overview.md): repository map, kinds, `tc96` manifest, where new code goes, feature anatomy.
- Guidelines: [env](docs/guidelines/env.md), [testing](docs/guidelines/testing.md), [CI](docs/guidelines/ci.md), [packages](docs/guidelines/packages.md).
- Waves: [how one runs](docs/process/waves.md), [audit](docs/process/audit.md), [roadmap](docs/waves/foundation/README.md).
- [`docs/process/template.md`](docs/process/template.md): `template:init`, `template:check`, `CHANGELOG.md`, `.tc96-template.json`.
- [`.oxlintrc.json`](.oxlintrc.json): the import rules between workspaces, one override per kind folder.
- [`packages/infra/database/README.md`](packages/infra/database/README.md): tenant table, roles, migrations, seed, deploy.
- [`test-cases/`](test-cases/README.md): the scenarios and their proofs.
- tc96 ([0016](docs/decisions/0016-adopt-tc96-harness.md)): [foundations](docs/foundations/README.md), [stack](docs/stack/README.md), [versions](docs/REQUIREMENTS.md), [docs](docs/README.md).

## Scoped instructions

Read the one for the folder you change.

- [apps/api](apps/api/AGENTS.md)
- [apps/admin](apps/admin/AGENTS.md)
- [apps/web](apps/web/AGENTS.md)
- [apps/mobile](apps/mobile/AGENTS.md)
- [apps/desktop](apps/desktop/AGENTS.md)
- [apps/playwright](apps/playwright/AGENTS.md)
- [packages/core](packages/core/AGENTS.md)
- [packages/infra](packages/infra/AGENTS.md)
- [packages/auth](packages/auth/AGENTS.md)
- [packages/ui](packages/ui/AGENTS.md)
- [packages/tooling](packages/tooling/AGENTS.md)
