# packages/tooling
Runners (kind `runner`: a process that acts on the repository, imported by nobody) and kits (kind `kit`: configure or test).

## Rules
- Nobody imports a runner (B8). A kit is a `devDependency` of whoever uses it, imported only from `test/**` (B7).
- Extend before creating: a new mode of a runner or a new entry of a kit comes before a new workspace.
- `@tc96/test-kit` holds generic helpers only, none that knows a workspace. `@tc96/package-checks` owns the `tc96` manifest reader and `checkEntries`.
- A change to a rule of `@tc96/boundaries` needs a fixture test proving what it refuses, and an updated README.
- After a manifest or dependency change run `bun run lint:generate`; B13 fails when the `[lint]` region of `bunfig.toml` differs.
- A test that builds the repository root from `import.meta.dir` must sit in a workspace of `REPOSITORY_WIDE` or `ROOT_READERS` in `@tc96/affected-tests`.
- A standalone process that opens the database is a runner here, with its own `.env.example`; its database tests stay out of `test:tooling` or use PGlite.
- A third-party dependency used by two workspaces is `catalog:` (B16).

## Commands
```sh
bun run test:tooling
bun run --filter '@tc96/boundaries' test
cd packages/tooling/boundaries && bun test ./test/boundaries.test.ts
bun run test:affected --dry-run
```
`bun run test:tooling` runs every tooling workspace, including the rules over the real repository.

## Read before changing
- [boundaries README](boundaries/README.md): what each rule B1 to B16 refuses.
- [docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md) section 4.1: where a new runner or kit goes.
- [affected-tests README](affected-tests/README.md): how the scoped run selects workspaces.
