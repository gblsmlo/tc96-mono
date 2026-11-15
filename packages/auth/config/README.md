# @tc96/auth-config

The server configuration of auth in the auth family (ADR-0003): `createAuth(db, options)` builds the [Better Auth](https://better-auth.com) instance on the consumer's own database and schema, and `authEnv` holds the env keys the api needs, as a zod shape for its `createEnv`. It knows no HTTP and no app: `@tc96/auth-api` mounts the handler.

It imports no other package of the family. The type of its `schema` option, `AuthTables`, comes from `@tc96/database/schemas` by `import type` only. One entry, `.`.

Dependencies: `better-auth 1.7.14`, `drizzle-orm 0.45.4` and `zod 4.6.7`, at the versions the whole repository pins, one hoisted copy each.

## `createAuth`

Called once, from the api's composition root (`apps/api/src/index.ts`), with the database client, the schema module of `@tc96/database` and the secret from the api's own env:

```ts
// apps/api/src/index.ts
import { createAuth } from '@tc96/auth-config'
import { createDb } from '@tc96/database'
import * as schema from '@tc96/database/schemas'
import { env } from './env'

const db = createDb(env.DATABASE_URL)
export const auth = createAuth(db, {
  schema,
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: [env.WEB_URL],
})
```

| Option | |
| --- | --- |
| `schema` | The schema namespace of `@tc96/database/schemas`: `users` and the six auth tables (`organizations`, `sessions`, `accounts`, `verifications`, `members`, `invitations`), under these keys (`AuthTables`). Other keys are ignored. |
| `secret` | At least 32 characters of high entropy (`openssl rand -base64 32`). |
| `baseURL` | The api's own origin, where `/api/auth/*` is served. |
| `trustedOrigins` | Origins allowed to call `/api/auth/*` with credentials (the web app). |
| `cookieDomain` | Parent domain of the session cookie (`example.com`), so every subdomain shares it. Host-only when unset. |
| `sendVerificationEmail` | Sends the email verification link (AUTH-03). With it, sign-up sends the link, an unverified email cannot sign in (`requireEmailVerification`), and opening the link verifies and signs in. |
| `sendResetPassword` | Sends the password reset link and token. With it, `request-password-reset` works and a reset revokes the user's sessions; without it, it answers 400 `RESET_PASSWORD_DISABLED`. |
| `sendInvitationEmail` | Sends an organization invitation (the same as `organization.sendInvitationEmail`, which wins when both are set). |
| `organization` | Options of Better Auth's organization plugin, spread over the family's defaults, so a key here wins: `requireEmailVerificationOnInvitation: true` and the `sendInvitationEmail` above. The plugin is on, without teams. |

`db` is any drizzle Postgres database (`PgDatabase<PgQueryResultHKT, any>`): node-postgres, Bun SQL or PGlite, whatever its schema generic, because the adapter reads the tables from `schema`, not from the client.

`Auth` is the type of the instance (`ReturnType<typeof createAuth>`), and `AuthSession` the type `auth.api.getSession` answers.

With `baseURL` on `http` and no `cookieDomain`, the session cookie is `better-auth.session_token`, host-only and without `Secure`. With `baseURL` on `https` and `cookieDomain`, it is `__Secure-better-auth.session_token`, with `Domain=<cookieDomain>`, `Secure`, `HttpOnly` and `SameSite=Lax`.

## Email (AUTH-03)

The three senders are plain functions the app injects, as it injects `db` and `schema`: the family imports no mail provider and sends nothing by itself. Each receives what Better Auth hands it:

| Sender | Receives | Called by |
| --- | --- | --- |
| `sendVerificationEmail` | `{ user, url, token }`: `url` opens `GET /api/auth/verify-email?token=…&callbackURL=…` | `sign-up/email` and `send-verification-email` |
| `sendResetPassword` | `{ user, url, token }`: `url` opens `GET /api/auth/reset-password/:token`; `token` goes to `POST /api/auth/reset-password` with the new password | `request-password-reset`, only for an email that exists (the answer is the same either way) |
| `sendInvitationEmail` | `{ id, email, role, organization, invitation, inviter }`: Better Auth builds no URL, so the sender links to the app's own accept page | `organization/invite-member` |

```ts
// apps/api/src/index.ts: the only place that knows the provider
const auth = createAuth(db, {
  schema,
  ...authOptionsFrom(env),
  sendVerificationEmail: async ({ user, url }) => provider.send(user.email, 'Confirme seu e-mail', url),
  sendResetPassword: async ({ user, url }) => provider.send(user.email, 'Redefina sua senha', url),
  sendInvitationEmail: async ({ email, id }) => provider.send(email, 'Você foi convidado', `${env.ADMIN_URL}/invitations/${id}`),
})
```

- **With `sendVerificationEmail`:** `emailVerification` sends on sign-up (`sendOnSignUp`) and signs in when the link is opened (`autoSignInAfterVerification`), and `emailAndPassword.requireEmailVerification` is on: sign-up opens no session, and sign-in answers 403 `EMAIL_NOT_VERIFIED` until the link is opened.
- **With `sendResetPassword`:** `emailAndPassword.sendResetPassword`, with `revokeSessionsOnPasswordReset`: whoever resets a password because it leaked also ends the sessions opened with it. A token works once and for one hour.
- **Invitations always need a verified email** (`requireEmailVerificationOnInvitation: true`, explicit): the ids are serial, so knowing one proves nothing, and only a verified address proves the recipient owns it. Listing, accepting or rejecting an invitation with an unverified email answers 403.
- **Without senders**, `createAuth` behaves as before AUTH-03: sign-up signs in at once, unverified; `request-password-reset` answers 400; an invitation can be created, but **nobody can accept it**, because nobody can verify an email. Invitations stay unusable until the app injects `sendVerificationEmail` (and, to reach the recipient, `sendInvitationEmail`).
- **Never mark `emailVerified` by hand** on a path a visitor reaches (a sign-up that provisions the user verified, an invitation shortcut): it defeats both checks above, and anyone could claim the invitations of an address they do not own. `apps/api/test/no-verified-bypass.test.ts` scans every `src/**` of the repository for it; the seeds are the only allowlisted path.

## `authEnv`

A Zod 4 shape (a plain object of zod schemas), so the api spreads it into its own `createEnv` and a missing or malformed value fails at boot. The client env, `authClientEnv` (`PUBLIC_API_URL`, `PUBLIC_ADMIN_URL`), lives in the isomorphic entry `@tc96/auth-schemas/env` (T49 of CORE-04), so a client app reads it without depending on this server sdk:

```ts
// apps/api/src/env.ts
import { authEnv } from '@tc96/auth-config'
import { createEnv, databaseEnv } from '@tc96/env'

export const env = createEnv({ ...databaseEnv, ...authEnv })
```

| Shape | Key | Rule |
| --- | --- | --- |
| `authEnv` (the api) | `BETTER_AUTH_SECRET` | `z.string().min(32)` |
| | `BETTER_AUTH_URL` | `z.url()`: the api's origin, `baseURL` |
| | `WEB_URL` | `z.url()`: the web app's origin, in `trustedOrigins` |

## Decisions

- **One identity.** Better Auth's user is the `users` row of `@tc96/database`: `usePlural` points the models at `users`, `sessions`, `accounts`, `verifications`, `organizations`, `members` and `invitations`, and `generateId: 'serial'` lets Postgres generate the integer ids. The password (hashed) and the tokens live in `accounts` and `sessions`, never in `users`.
- **Ids are integers, answered as strings.** Better Auth answers every id as a string (`session.user.id === '1'`); whoever calls a core function converts it with `Number()`. `session.activeOrganizationId` is typed string but arrives as a number (the plugin declares no `references` on it, so the adapter skips its id conversion): always go through `Number()`.
- **The tables are plain drizzle tables of `@tc96/database`** (`src/schemas/auth.ts`), migrated by its drizzle-kit. Do not use `npx auth generate` or `auth migrate`. The adapter checks the tables against what Better Auth writes on the first query, so a drift fails the consumer's auth tests, not `createAuth`.
- **`db` is the first argument**, as in the other core packages. Whoever calls `createAuth` is the app's composition root, with the secret from its own env.
- **Email and password only** (`emailAndPassword`), plus the organization plugin, always on. Social providers and other plugins come as options when a consumer needs them; a plugin with its own table needs that table in `@tc96/auth-schemas` first.
- **`cookieDomain` for subdomains.** Set it when the api and the web app live on subdomains of one domain (`api.example.com`, `app.example.com`); leave it unset for a single host.

## Development

A source workspace with no build: its `exports` and those of `@tc96/auth-schemas` point at the TypeScript source, and the api bundles it (`bun build --target bun`).

```bash
bun test              # createAuth on PGlite, the env shape, entry purity and the bundle
bun run typecheck
```

The tests build on the test database of `@tc96/database`: `createTestDb()` of `@tc96/database/testing`, PGlite in memory built from the real migrations of `drizzle/`, with the schema of `@tc96/database/schemas`:

- `test/auth.test.ts`: sign-up into `users` and `accounts` with a hash, sign-in with a cookie and `getSession`, the wrong password (401) and no cookie (`null`), the organization with integer ids, and the two session cookies (host-only on `http`, `__Secure-` with `Domain=` on `https`).
- `test/email.test.ts`, with a fake sender: sign-up hands a verification link to it, sign-in answers 403 before the link is opened and 200 after, and a tampered link verifies nothing; a reset request hands a token to it, the new password signs in, the old one fails, the old session ends and the token is refused the second time, and an unknown email gets the same answer with nothing sent; creating an invitation hands it to the sender, an unverified recipient (a session opened before the app had a verification sender) gets 403 on list and accept, and once verified accepts and becomes a member with the invited role; `organization.sendInvitationEmail` wins over the top-level one; without senders, sign-up signs in unverified, a reset answers 400 and an invitation can never be accepted.
- `test/env.test.ts`: `authEnv` accepts a valid set and refuses a short secret and an invalid URL, naming the key; `authClientEnv` is no longer exported here.
- `test/entries.test.ts` pins the imports of the source and of the bundle, and the public export list (`createAuth`, `authEnv`).
