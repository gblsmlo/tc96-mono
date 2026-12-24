# @tc96/auth-config

The server configuration of auth in the auth family: `createAuth(db, options)` builds the [Better Auth](https://better-auth.com) instance on the consumer's own database and schema, and `authEnv` holds the env keys the api needs, as a zod shape for its `createEnv`, and `accessControl` and `accessRoles` turn the roles and grants of `@tc96/auth-schemas/access` into Better Auth's access control (AUTHZ-01), and `platformAccessControl` and `platformAccessRoles` do the same for the platform roles of the `admin` plugin. It knows no HTTP and no app: `@tc96/auth-api` mounts the handler.

From the family it imports only the contract's `@tc96/auth-schemas/access`. The type of its `schema` option, `AuthTables`, comes from `@tc96/database/schemas` by `import type` only. One entry, `.`.

Dependencies: `better-auth 1.7.14`, `drizzle-orm 0.45.4` and `zod 4.6.7`, at the versions the whole repository pins, one hoisted copy each, and `@tc96/auth-schemas` of the workspace.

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
| `nativeApp` | `true` accepts a native app: its requests carry the session cookie and no `Origin`, which Better Auth refuses without its `expo` plugin. The app's scheme goes in `trustedOrigins`. Off when unset. |
| `ipAddressHeaders` | The request headers that carry the client's IP, in order (`['x-real-ip']`): Better Auth's `advanced.ipAddress.ipAddressHeaders`, the key of its rate limit. Name only the header the trusted proxy in front of the api sets; never set it when the api is reached directly, since a client could forge it. Unset, Better Auth reads a single-valued `x-forwarded-for`, and without an IP every client shares one bucket per path in production. |
| `rateLimitEnabled` | Turns Better Auth's rate limit on or off (`rateLimit.enabled`). Unset, Better Auth decides from `process.env.NODE_ENV` when it loads (on only in `production`), so a deployment that leaves `NODE_ENV` unset runs without it; the api passes its own decision (`composeAuth`). |
| `signInAttempts` | Where the failed sign-ins of each email are counted (`SignInAttemptGateway`: `countFailuresSince(email, since)`, `recordFailure(email, at, forgetBefore)`). The limit itself is always on; unset, the failures live in this process only, so the api passes `createSignInAttemptStore(db)` of `@tc96/database/stores`. |
| `sendVerificationEmail` | Sends the email verification link (AUTH-03). With it, sign-up sends the link, an unverified email cannot sign in (`requireEmailVerification`), and opening the link verifies and signs in. |
| `sendResetPassword` | Sends the password reset link and token. With it, `request-password-reset` works, a link lasts 30 minutes and only the newest of a user works, and a reset revokes the user's sessions and opens none; without it, it answers 400 `RESET_PASSWORD_DISABLED`. |
| `sendInvitationEmail` | Sends an organization invitation (the same as `organization.sendInvitationEmail`, which wins when both are set). |
| `organization` | Options of Better Auth's organization plugin, spread over the family's defaults, so a key here wins: `ac: accessControl`, `roles: accessRoles`, `creatorRole: 'owner'` (`CREATOR_ROLE`), `allowUserToCreateOrganization: true`, `requireEmailVerificationOnInvitation: true`, the `sendInvitationEmail` above, and `teams: { enabled: true }`. The plugin is on with teams: a workspace is Better Auth's team, and its creator joins it. |

`db` is any drizzle Postgres database (`PgDatabase<PgQueryResultHKT, any>`): node-postgres, Bun SQL or PGlite, whatever its schema generic, because the adapter reads the tables from `schema`, not from the client.

## Email and sign-in limit

- **One spelling of an email.** Before Better Auth reads the body of `/sign-up/email`, `/sign-in/email` and `/request-password-reset`, a `hooks.before` trims the email and lowers its case (`normalizeEmail` of `@tc96/auth-schemas/validators`, in `src/email-normalization.ts`): `" Ana@X.com "` and `ana@x.com` reach one account.
- **5 failures per email in 15 minutes.** The same hook refuses a sign-in of an email that failed 5 times in the last 15 minutes with 429 `TOO_MANY_ATTEMPTS` (`@tc96/auth-schemas/errors`), before the password is checked and whatever the IP; a `hooks.after` counts a sign-in answered 401 (unknown email or wrong password) and nothing else (`src/sign-in-limit.ts`). It sits beside Better Auth's own limit per IP, and holds in every environment.

`Auth` is the type of the instance (`ReturnType<typeof createAuth>`), and `AuthSession` the type `auth.api.getSession` answers.

With `baseURL` on `http` and no `cookieDomain`, the session cookie is `better-auth.session_token`, host-only and without `Secure`. With `baseURL` on `https` and `cookieDomain`, it is `__Secure-better-auth.session_token`, with `Domain=<cookieDomain>`, `Secure`, `HttpOnly`, `SameSite=Lax` and `Path=/`.

## Session

A session lasts 30 days (`Max-Age=2592000`, and `expiresAt` 30 days ahead in `sessions`). A read of the session made 15 days or more after its expiry was last set (`getSession`, whoever calls it) writes a new 30-day expiry and answers a new `Set-Cookie`; a read before then changes nothing. So a session in use never lapses, and one left unread ends 30 days after its last renewal.

The new `Set-Cookie` only reaches the browser if whoever read the session passes it on: `authPlugin` of `@tc96/auth-api` does it on every route with `{ auth: true }` or `{ permission }`, and the admin's session guard passes on the one its `GET /me` answers. Without that, the browser drops the cookie at its old `Max-Age` while the database still holds the session.

## Access control (AUTHZ-01)

`accessControl` is `createAccessControl(STATEMENTS)` of `better-auth/plugins/access`, and `accessRoles` holds one `accessControl.newRole(ROLE_GRANTS[role])` per role of `ROLES` (`owner`, `admin`, `member`), all from `@tc96/auth-schemas/access`. `createAuth` passes them to the organization plugin by default, so `auth.api.hasPermission` (the `permission` macro of `@tc96/auth-api`) and the plugin's own endpoints (creating an invitation, removing a member) answer from the same matrix: Better Auth's default roles, plus every `user` action for `owner` and `admin`.

## Platform admin

`platformAccessControl` is `createAccessControl(PLATFORM_STATEMENTS)`, Better Auth's default statements of the `admin` plugin, and `platformAccessRoles` holds one role per `PLATFORM_ROLES` (`admin`, `user`) with exactly `PLATFORM_ROLE_GRANTS`. `createAuth` always turns the `admin` plugin on with them, `defaultRole: 'user'` and `adminRoles: ['admin']`; the role lives in `users.role`, apart from the role in an organization. The platform `admin` lists, reads and bans users of every organization, and lists and revokes sessions; a ban deletes the user's sessions and refuses every new one (403 `BANNED_USER`). No role holds `impersonate`, `impersonate-admins` or `set-role`, the sign-up refuses a `role` (400 `FIELD_NOT_ALLOWED`), and `adminUserIds` is not used, since it would grant everything: the first platform admin is set in the database by whoever operates it. The decision is in `docs/architecture/decisions/0015-workspaces-as-teams-and-platform-admin.md`.

- Any signed-in user may create an organization (`allowUserToCreateOrganization: true`) and becomes its `owner` (`creatorRole`), with it active on that session.
- A new session activates one of the user's organizations (`databaseHooks.session.create.before`, read through Better Auth's adapter), when the user has one and the session comes without `activeOrganizationId`: otherwise each sign-in would start without an active organization, and the permission, which is checked against the role in the active organization, would answer 403 to an owner. It picks the oldest membership whose role manages something (grants more than `ac:read`: today `owner` and `admin`), else the oldest one; oldest is `createdAt`, then `id`, so the choice is deterministic. Preferring a managing role keeps an admin who is a plain member elsewhere from landing, at each sign-in, where every route answers 403, while the admin has no organization switcher (AUTHZ-01 gap L1). A member of several organizations who manages none still lands on the oldest one.
- A user who just signed up belongs to no organization, so a route that asks for a permission answers 403 until the user creates one or is added to one.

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
- **With `sendResetPassword`:** `emailAndPassword.sendResetPassword`, with `revokeSessionsOnPasswordReset`: whoever resets a password because it leaked also ends the sessions opened with it. A token works once and for 30 minutes (`resetPasswordTokenExpiresIn`), and a new request deletes the user's earlier reset links (`dropEarlierResetLinks`, a `databaseHooks.verification.create.before` in `src/password-reset.ts`), so only the newest works.
- **Invitations always need a verified email** (`requireEmailVerificationOnInvitation: true`, explicit): the ids are serial, so knowing one proves nothing, and only a verified address proves the recipient owns it. Listing, accepting or rejecting an invitation with an unverified email answers 403.
- **Without senders**, `createAuth` behaves as before AUTH-03: sign-up signs in at once, unverified; `request-password-reset` answers 400; an invitation can be created, but **nobody can accept it**, because nobody can verify an email. Invitations stay unusable until the app injects `sendVerificationEmail` (and, to reach the recipient, `sendInvitationEmail`).
- **Never mark `emailVerified` by hand** on a path a visitor reaches (a sign-up that provisions the user verified, an invitation shortcut): it defeats both checks above, and anyone could claim the invitations of an address they do not own. `packages/tooling/package-checks/test/no-verified-bypass.test.ts` scans every `src/**` of the repository for it; the seeds are the only allowlisted path.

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
- **The roles have one source.** The words `owner`, `admin` and `member` and what each may do live in `@tc96/auth-schemas/access`; this package only builds Better Auth's objects from them (`test/access-single-source.test.ts` of the contract fails on a quoted role elsewhere in `src/**`). `test/access.test.ts` fails when a Better Auth upgrade changes its default statements or roles, so the copy in the contract cannot drift silently.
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
- `test/email.test.ts`, with a fake sender: sign-up hands a verification link to it, sign-in answers 403 before the link is opened and 200 after, and a tampered link verifies nothing; a reset request hands a token to it, the new password signs in, the old one fails, the old session ends and the token is refused the second time, and an unknown email gets the same answer with nothing sent; creating an invitation hands it to the sender, an unverified recipient (a session opened before the app had a verification sender) gets 403 on list and accept, and once verified accepts and becomes a member with the invited role; `organization.sendInvitationEmail` wins over the top-level one; without senders, sign-up signs in unverified, a reset answers 400 and an invitation can never be accepted. The lifetimes, under `setSystemTime`: a reset link works one second before its 30 minutes end and fails one second after, a verification link the same around its hour, an invitation the same around its 48 hours (Better Auth's defaults, which `createAuth` keeps).
- `test/email.test.ts`, the reset link: of two links only the newer works, a new link for one user leaves another user's working, a reset ends every session of the user and opens none, and `" Ana@X.com "` reaches the account.
- `test/sign-in-limit.test.ts`: the limit per email, through `auth.handler` with the memory gateway: the sixth attempt after five failures answers 429 `TOO_MANY_ATTEMPTS` with the right password too, four failures still let it in, the IP does not matter, another email is not affected, an unknown email is limited the same way, spellings of one email count together, a failure stops counting 15 minutes after it (one second either side), only a 401 counts, the refused attempts do not count, and a gateway passed in gets the normalized email.
- `test/rate-limit.test.ts` runs `test/rate-limit-process.ts` with `NODE_ENV=production` (Better Auth's rate limit is on only there): with `ipAddressHeaders: ['x-real-ip']`, a fourth password reset from one IP answers 429 and another IP still gets 200; without it, the other IP gets 429 too, from the shared bucket. A fourth sign-in within ten seconds from one IP answers 429 too, while another IP still gets its 401.
- `test/env.test.ts`: `authEnv` accepts a valid set and refuses a short secret and an invalid URL, naming the key; `authClientEnv` is no longer exported here.
- `test/access.test.ts`: `accessControl` holds Better Auth's default statements plus `user`, and each of `accessRoles` exactly `ROLE_GRANTS`; any user creates an organization and becomes its owner; a member's invitation is refused (403) and an admin's accepted; `hasPermission` answers `user:update` for owner and admin only; a new session activates the user's oldest organization, prefers a newer one where the role manages something, and stays without one for a user who has none; `pickActiveMembership` breaks a `createdAt` tie by `id`; a key of `options.organization` (`allowUserToCreateOrganization: false`) wins over the defaults.
- `test/access.test.ts` also: each organization role is authorized exactly what `roleCan` answers; `platformAccessControl` holds Better Auth's default statements of the `admin` plugin, each of `platformAccessRoles` exactly `PLATFORM_ROLE_GRANTS`, and the plugin answers each platform role what `platformRoleCan` answers.
- `test/workspaces.test.ts`: creating, renaming and deleting a workspace, and putting a member in one and taking one out, follow `ROLE_GRANTS`; the creator joins; someone outside the organization never enters; every list and write stays in the active organization, with two organizations.
- `test/platform-admin.test.ts`: the platform admin lists and bans users of every organization, and a ban ends the sessions; every other user, an organization's owner included, gets 403 on each `/admin/*` route; nobody impersonates or sets a platform role, and the sign-up sets none.
- `test/entries.test.ts` pins the imports of the source and of the bundle, and the public export list (`accessControl`, `accessRoles`, `authEnv`, `createAuth`, `platformAccessControl`, `platformAccessRoles`).
