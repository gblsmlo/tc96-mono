# @tc96/auth-schemas

The bottom of the auth family (ADR-0003): the persistence model and the validation rules of auth, with no dependency on any other `@tc96/auth-*` package. A source workspace of this repository (no build); `@tc96/database` adopts the tables into its Drizzle schema and generates and applies the migrations (ADR-0002; phase 2 of TPL-01 moves them there as concrete tables). The package ships no migration and opens no connection.

Three entries, chosen explicitly (there is no `.` entry), all isomorphic:

- `@tc96/auth-schemas/tables`: the auth column builders and the `authSchema({ users })` factory. Imports only `drizzle-orm` and `drizzle-orm/pg-core`.
- `@tc96/auth-schemas/validators`: the zod schemas and field validators of sign-in and sign-up. Imports only `zod`.
- `@tc96/auth-schemas/env`: `authClientEnv`, the zod shape of the env a client app exposes to the browser (`PUBLIC_API_URL`, `PUBLIC_ADMIN_URL`), moved here from `@tc96/auth-config` (T49 of CORE-04). Imports only `zod`.

Dependencies: `drizzle-orm 0.45.4` and `zod 4.6.7`, at the versions the whole repository pins, one hoisted copy each.

## `./tables`

`authSchema({ users })` returns the six tables Better Auth (with the organization plugin) reads and writes: `organizations`, `sessions`, `accounts`, `verifications`, `members` and `invitations`. Columns, defaults, foreign keys (`on delete cascade`, and `set null` for `sessions.active_organization_id`), indexes and index names are those of tc96-mono's `@tc96/database`, so a consumer that already has these tables gets no migration when it adopts the factory. Spread them in the consumer's schema module, next to its own `users` table:

```ts
// packages/infra/database/src/schemas/auth.ts
import { authSchema } from '@tc96/auth-schemas/tables'
import { users } from './users'

export const { organizations, sessions, accounts, verifications, members, invitations } = authSchema({ users })
```

Then run the consumer's `drizzle-kit generate` as for any other table (with `casing: 'snake_case'`, as tc96-mono does). Every column change in a new version of this package becomes a migration in the consumer: run `db:generate` after an upgrade.

`users` is the consumer's table: it must have an integer `id` (`UsersTable`; a table with a text or uuid `id` is a type error). `userColumns` holds the columns Better Auth requires in it (`name`, `email` unique, `emailVerified`, `image`), and `timestamps` the `createdAt`/`updatedAt` pair:

```ts
import { integer, pgTable } from 'drizzle-orm/pg-core'
import { timestamps, userColumns } from '@tc96/auth-schemas/tables'

export const users = pgTable('users', { id: integer().primaryKey().generatedAlwaysAsIdentity(), ...userColumns, ...timestamps })
```

A consumer that needs extra columns in one of the six tables builds that table by hand with the builders (`organizationColumns()`, `sessionColumns(users, organizations)`, `accountColumns(users)`, `verificationColumns()`, `memberColumns(users, organizations)`, `invitationColumns(users, organizations)`), keeps the index names, and passes the resulting object to `createAuth` as its `schema`:

```ts
import { index, integer, pgTable, text } from 'drizzle-orm/pg-core'
import { authSchema, memberColumns, timestamps } from '@tc96/auth-schemas/tables'
import { users } from './users'

export const { organizations, sessions, accounts, verifications, invitations } = authSchema({ users })

export const members = pgTable(
  'members',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    ...memberColumns(users, organizations),
    title: text(), // the consumer's own column
    createdAt: timestamps.createdAt,
  },
  (table) => [
    index('members_organization_id_idx').on(table.organizationId),
    index('members_user_id_idx').on(table.userId),
  ],
)
```

`AuthSchema` is the type of that object: `{ users }` plus the six tables.

### Ids are integers; Better Auth answers them as strings

Every table has `id: integer().primaryKey().generatedAlwaysAsIdentity()`, and the foreign keys are integers. Better Auth's API, though, types every id as a string: `session.user.id`, `session.session.activeOrganizationId` and the ids of its organization endpoints arrive as `'42'`, not `42`. Convert at the boundary (`Number(session.user.id)`) before querying the consumer's own tables with them.

## `./validators`

Zod 4 schemas with the pt-BR messages of the tc96-mono web app, and Better Auth's default password limits (`MIN_PASSWORD_LENGTH = 8`, `MAX_PASSWORD_LENGTH = 128`):

| Schema | Rule | Message |
| --- | --- | --- |
| `emailSchema` | trimmed, then `local@domain.tld` | `Informe um e-mail válido.` |
| `nameSchema` | trimmed, then not empty | `Informe seu nome.` |
| `requiredPasswordSchema` | not empty, any length (sign-in) | `Informe sua senha.` |
| `passwordSchema` | 8 to 128 characters (sign-up) | `A senha precisa ter ao menos 8 caracteres.` / `A senha pode ter no máximo 128 caracteres.` |

`signInInput` (`email`, `password`) and `signUpInput` (`name`, `email`, `password`) validate a whole body (a route, a test), with the types `SignInInput` and `SignUpInput`. `validateEmail`, `validateName`, `validateRequiredPassword` and `validatePassword` validate one field, for a form that validates field by field (TanStack Form): each returns the first message of its schema, or `undefined`.

```ts
import { signUpInput, validatePassword } from '@tc96/auth-schemas/validators'

validatePassword('short') // 'A senha precisa ter ao menos 8 caracteres.'
signUpInput.parse({ name: ' Ana ', email: 'ana@example.com', password: 'correct horse' }) // name: 'Ana'
```

## Development

```bash
bun test              # unit, fixture migrations on PGlite, drift and parity with tc96-mono, entry purity
bun run typecheck
bun run db:generate   # after changing the factory: regenerates the fixture migrations in packages/auth/testing/drizzle
```

The tests build on a fixture consumer, `test/schema.ts` (a `users` table identical to tc96-mono's, written out by hand, plus `authSchema({ users })`), and its migrations, which `bun run db:generate` writes into the kit `@tc96/auth-testing` (`packages/auth/testing/drizzle`) and the tests read by path (`test/fixture-db.ts`, with `createPgliteDb` of `@tc96/test-kit`):

- `test/drift.test.ts` fails when the factory changes without `bun run db:generate`.
- `test/tables/parity.test.ts` diffs the fixture against a copy of tc96-mono's last snapshot (`test/fixtures/tc96-mono-0003_snapshot.json`): an empty diff is the proof that the consumer adopts the factory without a migration.
- `test/env.test.ts`: `authClientEnv` accepts the two URLs and refuses anything else, naming the key.
- `test/entries.test.ts` pins the imports of each entry, in the source and in the bundle.
