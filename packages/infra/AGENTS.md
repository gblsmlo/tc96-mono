# packages/infra
Technical packages (kind `infra`): persistence, env, observability, provider clients. No business rules.

## Rules
- `infra` imports only `infra`. A domain only by `import type`, declared in `devDependencies`, because the store implements its port (B2); never `contract`, `sdk`, `client` or `ui` (B2).
- Every table lives in `@tc96/database` `src/schemas`, with `drizzle-orm` and `drizzle-orm/pg-core` only: no Zod, no driver. Every store lives in `src/stores`.
- A store selects the public columns by name (`satisfies Record<keyof User, PgColumn>`) and holds all the SQL.
- A tenant table is declared with `tenantTable`, needs a hand-written `FORCE ROW LEVEL SECURITY` migration (`db:generate -- --custom`), and its store runs inside `withOrganization` and filters by `organizationId` too. A table that is not tenant-owned goes in the `notTenantOwned` allowlist of `test/tenancy.test.ts`, with the reason.
- After changing a table run `bun run db:generate`; `test/drift.test.ts` fails otherwise. Migrations only go forward: never a hand-written rollback, never `npx auth generate` or `auth migrate`.
- Importing `@tc96/database` opens no connection; only an app's composition root calls `createDb(url)`.
- No infra package reads the environment (ARCH-11): the app's `env.ts` reads it and its composition root passes the values, as `createLogger({ level, pretty })` of `@tc96/observability/runtime` takes them.
- Test helpers of a service live in that package's `./testing` entry. `@tc96/test-kit` holds only generic ones.
- `@electric-sql/pglite` (`catalog:`) and `drizzle-seed` (`0.3.1`) are optional peers of `@tc96/database`.
- `@tc96/helpers`: one file per responsibility, imported as `@tc96/helpers/<file>`, no barrel; pure functions with no `@tc96/*` import; `now` is an argument, never `new Date()` inside.

## Commands
```sh
bun run --filter '@tc96/database' test
cd packages/infra/database && bun test ./test/stores/users.test.ts
bun run db:generate
bun run db:migrate
```

## Read before changing
- [docs/architecture/overview.md](../../docs/architecture/overview.md) section 6: the inside of infra.
- [database README](database/README.md): "Tabela de tenant" and "Roles" before a tenant table; "Como uma tabela muda" before a migration.
- [.oxlintrc.json](../../.oxlintrc.json): the import rules of this folder.
