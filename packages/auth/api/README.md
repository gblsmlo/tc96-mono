# @tc96/auth-api

The HTTP side of auth in the auth family: `crossOriginPolicy({ allowedOrigins })` decides which browser origins may call the api, and `authPlugin(auth)` puts the [Better Auth](https://better-auth.com) instance built by `@tc96/auth-config` inside an [Elysia](https://elysiajs.com) app. It serves Better Auth's handler on `/api/auth/*` and adds two macros: a route with `{ auth: true }` receives `user` and `session`, or answers 401 in Problem Details (RFC 9457) without running its handler; a route with `{ permission: { resource, action } }` (AUTHZ-01) also needs the role of the user in the session's active organization to grant that action, or answers 403 in Problem Details.

It imports `@tc96/auth-config` (`Auth`) and `@tc96/auth-schemas/access` (`Permission`) from the family only as types: the instance comes in as an argument, and the roles and grants live in the contract. The one value it takes from the family is the `FORBIDDEN_ORIGIN` code of `@tc96/auth-schemas/errors`, which the client turns into its pt-BR message. One entry, `.`.

Dependencies: `elysia 1.4.30`, `better-auth 1.7.14` and `zod 4.6.7`, at the versions the whole repository pins, one hoisted copy each (the bundle imports `zod` at runtime for `unauthorizedProblemSchema` and `forbiddenProblemSchema`).

## Usage

`.use` the plugin in the app, after the app's own `onError`, and in every module that declares a route with `{ auth: true }`:

```ts
// apps/api/src/app.ts
import type { Auth } from '@tc96/auth-config'
import { authPlugin, unauthorizedProblemSchema } from '@tc96/auth-api'
import { Elysia } from 'elysia'
import { z } from 'zod'

export const createApiApp = ({ auth }: { auth: Auth }) =>
  new Elysia()
    .onError(/* the app's own 404, 422 and 500 */)
    .use(authPlugin(auth))
    .get('/me', ({ user }) => ({ id: Number(user.id), email: user.email }), {
      auth: true,
      response: { 200: z.object({ id: z.number(), email: z.string() }), 401: unauthorizedProblemSchema },
    })
```

| Export | |
| --- | --- |
| `authPlugin(auth)` | The Elysia plugin, named `'better-auth'`: `ALL /api/auth/*` to `auth.handler`, and the `auth` macro. |
| `PROBLEM_CONTENT_TYPE` | `'application/problem+json'`. |
| `unauthorizedProblem()` | `{ type: 'about:blank', title: 'Unauthorized', status: 401 }`, the body of the macro's 401. |
| `unauthorizedProblemSchema` | Its zod 4 schema, for `response: { 401: unauthorizedProblemSchema }`, so the 401 is typed in the route, the OpenAPI document and the Eden client. Elysia 1.4 takes zod through Standard Schema. |
| `forbiddenProblem(cause)` | `{ type: 'about:blank', title: 'Forbidden', status: 403, reason, detail }`, the body of the `permission` macro's 403. `reason` is the machine-readable extension member (RFC 9457, section 3.2) a client branches on: `'no-organization'` (detail `'No active organization'`) or `'missing-permission'` (detail `` `Missing permission ${resource}:${action}` ``). |
| `forbiddenProblemSchema` | Its zod 4 schema (a discriminated union on `reason`), for `response: { 403: forbiddenProblemSchema }`. |
| `FORBIDDEN_REASONS` | `['no-organization', 'missing-permission']`. |
| `crossOriginPolicy({ allowedOrigins })` | The Elysia plugin, named `'cross-origin-policy'` (seeded by the list): CORS with credentials for the listed origins only, and 403 `FORBIDDEN_ORIGIN` to a mutation from any other `Origin`, before routing. Throws at construction on an entry that is not an exact http(s) origin. |
| `CrossOriginPolicyOptions` | `{ allowedOrigins: readonly string[] }`. |
| `forbiddenOriginProblem()` | `{ type: 'about:blank', title: 'Forbidden', status: 403, code: 'FORBIDDEN_ORIGIN', detail: 'Origin not allowed' }`, the body of that 403. |
| `forbiddenOriginProblemSchema` | Its zod 4 schema. |

The session read of the macros passes on every `Set-Cookie` Better Auth answers with it: the renewed 30-day cookie of a session read 15 days or more after its expiry was set (see `@tc96/auth-config`), and the cleared cookie of an expired one, on the 401 too. A route's answer can therefore carry a `Set-Cookie` its handler never wrote.

Without a valid session cookie, a route with `{ auth: true }` answers:

```http
HTTP/1.1 401 Unauthorized
content-type: application/problem+json

{"type":"about:blank","title":"Unauthorized","status":401}
```

A route asks for a permission instead of a bare session, with a resource and an action of `STATEMENTS` (`@tc96/auth-schemas/access`), typed:

```ts
.get('/users', () => ..., {
  permission: { resource: 'user', action: 'list' },
  response: { 200: ..., 401: unauthorizedProblemSchema, 403: forbiddenProblemSchema },
})
```

With a session but without an active organization, or with a role that lacks the action, it answers:

```http
HTTP/1.1 403 Forbidden
content-type: application/problem+json

{"type":"about:blank","title":"Forbidden","status":403,"reason":"missing-permission","detail":"Missing permission user:list"}
```

## Cross-origin

Use the policy first, before any route, with the web's and the admin's origins:

```ts
new Elysia()
  .use(crossOriginPolicy({ allowedOrigins: ['https://app.example.com', 'https://admin.example.com'] }))
  .use(authPlugin(auth))
```

- An `Origin` in the list gets `Access-Control-Allow-Origin` with that origin and `Access-Control-Allow-Credentials: true`; its preflight also gets the methods (`GET, HEAD, POST, PUT, PATCH, DELETE`), the headers it asked for and a 600 s `Access-Control-Max-Age`. Any other `Origin`, `null` and near misses (another port, scheme or a longer host) included, gets no CORS header. Every answer carries `Vary: Origin`.
- A request that is not a read (anything but `GET`, `HEAD` and `OPTIONS`) with an `Origin` outside the list answers 403 in Problem Details with `code: 'FORBIDDEN_ORIGIN'`, before the body is parsed, the session read or the handler run.
- A request without `Origin` passes: browsers send it on every request that is not a `GET` or a `HEAD`, so its absence means a server (the admin's server functions call the api that way).
- Every preflight (`OPTIONS`) is answered by the policy's `onRequest` with 204, before routing: otherwise a route such as `ALL /api/auth/*` would take it. `OPTIONS /` and `OPTIONS /*` are declared too, so a route listing shows the preflight.
- It reads no env and no `NODE_ENV`: Better Auth's own origin check is skipped under `NODE_ENV=test`, this one never is.

## Decisions

- **The handler takes `/api/auth/*`, not `.mount`.** A `.mount(auth.handler)` without a path claims `/*`, and every route the app does not declare would get Better Auth's 404 instead of the app's own. A mount with a path strips that path, and Better Auth no longer finds its `basePath` (`/api/auth`). `.all('/api/auth/*', ({ request }) => auth.handler(request), { parse: 'none' })` keeps the full URL and leaves the body unread for Better Auth; `detail: { hide: true }` keeps it out of the app's OpenAPI document (Better Auth documents its own routes).
- **A macro, not a global guard.** A route opts in with `{ auth: true }`, so public and private routes share a module. The macro's `transform` calls `auth.api.getSession({ headers })` once per request, after Elysia parses the body but before it validates the body, query and params: without a session it throws `status(401, unauthorizedProblem())`, so the caller gets the 401 (never a 422 that tells which input the route accepts) and Elysia skips the handler. Parsing comes first, so a body that is not valid JSON still answers 400. A `getSession` that throws (the session store is down) answers 500. Its `resolve` hands the same session to the handler as `{ user, session }`. It sets `content-type` itself, because a hook that answers skips the app's `onAfterHandle`.
- **`permission` asks Better Auth, after the session.** Its `transform` reads the session as `auth` does (401 without one), answers 403 when `session.activeOrganizationId` is empty, and otherwise calls `auth.api.hasPermission({ headers, body: { permissions: { [resource]: [action] } }, asResponse: true })`: `{ success: false }`, or Better Auth's 401 for a user who is no longer a member of the active organization, is a 403 `missing-permission`; the organization is always named, so Better Auth's 400 (no active organization) cannot happen, and an organization deleted since the session was read is its 401 (no longer a member); any other answer throws, so the app answers 500 and never runs the handler. A route with `permission` needs no `auth: true`. Its `resolve` gives the handler `user`, `session` and `organizationId`, the active organization as a number: every query of the route filters by it, because the permission only says what the role may do, not on whom (the users routes of the api answer 404 for a user outside it). The check costs a second session read (`hasPermission` reads it again): the sdk does not import the database, and Better Auth already resolves the member and its role. The 403 names its cause in `detail`: the caller has proved its session, and learns only that it has no active organization or which permission the route asks for. The permission is checked against the role in the **active** organization (`users` is identity across tenants, AUTHZ-01).
- **Idempotent by name.** The plugin is named `'better-auth'`, so `.use(authPlugin(auth))` in the app and in each module registers one handler and one macro. A module with a `prefix` would mount its own `/<prefix>/api/auth/*`: use the plugin in modules without a prefix, as the routes of the app do, or declare the prefix on the routes (the macro itself works under a prefix; `test/auth-plugin.test.ts` pins both). The plugin has no `seed`, so Elysia dedups it by name alone: a second `.use(authPlugin(otherAuth))` in the same app is ignored, so use one `Auth` per app.
- **No `WWW-Authenticate` on the 401** (a waiver of HTTP-STATUS-10). The session is a cookie, and no IANA authentication scheme fits it; `Basic` or `Bearer` would be wrong, and `Basic` makes browsers open a login dialog. The 401 test asserts the header is absent, so the choice is pinned, not accidental.
- **Ids are strings.** Better Auth answers every id as a string: `user.id` is `'1'` for the `users` row `1`, and `session.userId` too. A core function takes it back with `Number(user.id)`; see `@tc96/auth-config` for `session.activeOrganizationId`.
- **Problem Details, without a dependency.** The 401 body is RFC 9457 with no `detail`, so nothing about the cookie leaks. The package carries its own `unauthorizedProblem` and does not depend on the consumer's error module; the app keeps its own `onError` for its 404, 422 and 500.

## Development

A source workspace with no build: its `exports` and those of `@tc96/auth-config` point at the TypeScript source, and the api bundles it (`bun build --target bun`).

```bash
bun test              # the plugin over PGlite through app.handle, entry purity and the bundle
bun run typecheck
```

The tests build on the test database of `@tc96/database` (`createTestDb()` of `@tc96/database/testing`: PGlite in memory built from the real migrations of `drizzle/`), and `createTestAuth(db)` in `test/test-auth.ts` (`createAuth` with fixed options, so no test reads an env file):

- `test/auth-plugin.test.ts`: sign-up (200, an `HttpOnly` `better-auth.session_token` cookie, the `users` row `1`), sign-in (200) and the wrong password (Better Auth's 401); the plugin used in two modules mounts one handler; `GET /private` with `{ auth: true }` answers 200 with `user.id` as a string and the `session`, and 401 `application/problem+json` without a cookie or with a forged one, without `WWW-Authenticate` and without running the handler, typed for Eden; under a module `prefix` the handler is mounted again at `/<prefix>/api/auth/*` and the macro still answers 401; `GET /nope` answers the app's 404, not Better Auth's.
- `test/permission.test.ts`: the `permission` macro over an organization whose roles come from `createAuth`: an owner and an admin get 200, with the user and the `organizationId` as a number; a member gets 403 `Missing permission user:list`, a session without an active organization 403 `No active organization`, and no cookie or a forged one 401, none running the handler; 401 and 403 come before a 422; a user removed from the organization gets 403 on the session it still holds; a failing `hasPermission` answers 500; the 403 reaches Eden typed; `forbiddenProblem` carries `reason`, and its schema refuses a reason that does not match the detail.
- `test/cross-origin-policy.test.ts`: the policy on a bare Elysia app: the preflight and the read of the web and the admin get CORS with credentials, any other origin none; every mutation method (and any method that is not a read) from a foreign, `null` or near-miss origin answers 403 `FORBIDDEN_ORIGIN` without running the handler, even on a route that does not exist; the web, the admin and a request without `Origin` reach the handler; an entry that is not an exact origin fails at construction.
- `test/entries.test.ts` pins the imports of the source and of the bundle (`elysia`, `zod` and `@tc96/auth-schemas/errors`, `@tc96/auth-config` and `@tc96/auth-schemas/access` as types), and the public export list (`authPlugin`, `crossOriginPolicy`, `FORBIDDEN_REASONS`, `forbiddenOriginProblem`, `forbiddenOriginProblemSchema`, `forbiddenProblem`, `forbiddenProblemSchema`, `PROBLEM_CONTENT_TYPE`, `unauthorizedProblem`, `unauthorizedProblemSchema`).
