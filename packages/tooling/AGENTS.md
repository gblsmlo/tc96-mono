# packages/tooling
Runners (kind `runner`: a process that acts on the repository, imported by nobody) and kits (kind `kit`: configure or test).

## Rules
- Nobody imports a runner. A kit is a `devDependency` of whoever uses it, imported only from `test/**`.
- Extend before creating: a new mode of a runner or a new entry of a kit comes before a new workspace.
- `@tc96/test-kit` holds generic helpers only, none that knows a workspace. `@tc96/package-checks` owns the `tc96` manifest reader and `checkEntries`.
- A new workspace's name goes by hand into the lists of `.oxlintrc.json`; `bun run lint` checks the imports.
- A test that builds the repository root from `import.meta.dir` must sit in a workspace of `REPOSITORY_WIDE` or `ROOT_READERS` in `@tc96/affected-tests`.
- A standalone process that opens the database is a runner here, with its own `.env.example`; its database tests stay out of `test:tooling` or use PGlite.
- A third-party dependency used by two workspaces is `catalog:`.

## Commands
```sh
bun run test:tooling
bun run test:affected --dry-run
```
`bun run test:tooling` runs every tooling workspace.

## Read before changing
- [.oxlintrc.json](../../.oxlintrc.json): the import rules between workspaces.
- [docs/architecture/overview.md](../../docs/architecture/overview.md) section 4.1: where a new runner or kit goes.
- [affected-tests README](affected-tests/README.md): how the scoped run selects workspaces.
