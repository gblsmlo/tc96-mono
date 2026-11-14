# @tc96/auth-testing

The test kit of the auth family (private; its `exports` point at the TypeScript source, no build), brought from tc96-core for phase 1 of TPL-01 only (decision 1): it leaves in phase 2, when `config` and `api` test on the database of `@tc96/database`. A member of the family declares it in `devDependencies` only.

| Entry | What it gives |
| --- | --- |
| `@tc96/auth-testing/schema` | The fixture consumer: tc96-mono's `users` table built with `userColumns` and `timestamps`, plus the six tables of `authSchema({ users })`. |
| `@tc96/auth-testing/migrations` | `fixtureMigrationsFolder`: the folder `drizzle/` of this package, the SQL of that schema as a consumer's deploy runs it. |
| `@tc96/auth-testing/db` | `createFixtureDb()`: `createPgliteDb` of `@tc96/test-kit` over the two above, and its type `FixtureDb`. |

`@tc96/auth-schemas` owns and generates the migrations: `bun run db:generate` in `packages/auth/schemas` writes into `drizzle/` here (CORE-04, decision 4). The tests of `schemas` never import this kit (it depends on `schemas`); they read the folder by its path. `config` and `api` build their database with `createFixtureDb()`.
