# packages/auth
The auth family: `schemas` (contract), `config` and `api` (sdk, run in the api process), `actions` and `hooks` (client, talk to the api by HTTP).

## Rules
- `sdk` and `client` never import each other (B5), and nothing here imports another family (B6). Families compose in the app, by injection (`createAuth(db, { schema })`).
- `config` and `api` take `infra` only by `import type`, in `devDependencies`; tables arrive by injection (B2).
- Every `exports` entry declares its platform in the `tc96` manifest and uses nothing that platform forbids (B1, B9).
- The public export list of each entry is pinned in the package's `test/entries.test.ts` (`checkEntries` of `@tc96/package-checks`): change the source, that list and the package README together.
- Every `dependencies` entry must be imported by some `src/**` file (B14). These workspaces have no peers.
- Roles and permissions live only in `@tc96/auth-schemas/access`. A role written as a literal elsewhere fails `test/access-single-source.test.ts`.
- `@tc96/auth-schemas`: `./validators`, `./env` and `./access` import only `zod`; a new validator goes in `./validators`, in a file named by its domain.
- A call to the Better Auth client goes through an action in `actions`, which receives the client as an argument; the hook creates the client and passes it on.
- A client workspace never declares `@tc96/auth-config`.

## Commands
```sh
bun run --filter '@tc96/auth-config' test
cd packages/auth/schemas && bun test ./test/access.test.ts
bun run lint:generate
```
After a permission matrix change run `@tc96/auth-schemas`, `@tc96/auth-config` and `@tc96/api`.

## Read before changing
- [docs/AUTH.md](../../docs/AUTH.md): the source of the auth rules (session, routes, pages, env).
- [docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md) section 4.1: where new auth code goes.
- [boundaries README](../tooling/boundaries/README.md): what B1, B5, B6, B9 and B14 refuse.
