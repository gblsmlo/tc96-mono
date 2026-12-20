# @tc96/api

Elysia HTTP api: validates, calls the domain packages and answers in Problem Details. Serves Better Auth on `/api/auth/*`.

## Rules
- A new route declares `{ auth: true }` or `{ permission: { resource, action } }`. `test/route-inventory.test.ts` fails until it does, or until the route joins the public list with a reason.
- `src/index.ts` is the only place that opens the connection: `createDb(env.DATABASE_URL)` from `@tc96/database`. The api knows no table and no migration.
- A feature under `src/features/<capability>/` never imports `@tc96/database` and never builds a store or a use case: `src/app.ts` builds both and hands each feature its use cases.
- A handler validates with the feature's `<capability>.model.ts`, calls a use case and translates each refusal through `<capability>.refusals.ts`, one status per refusal. Other features read this one only through its `index.ts`.
- Every error leaves as Problem Details.
- Auth comes from `authPlugin(auth)` of `@tc96/auth-api`, used in `app.ts` and in every module with a protected route. `{ auth: true }` answers 401 without a session. `permission` also answers 403, with a machine-readable `reason`, when the session has no active organization or its role lacks the action, and its `resolve` adds `organizationId`, the active organization as a number.
- The build bundles its dependencies into `dist/index.js`; the image holds only `dist/`. `test/build.test.ts` runs the build script.
- The 401 and the 403 come before body, query and params are validated, and after the parse: a malformed body still answers 400. Every query of a `permission` route filters by the `organizationId` the macro resolves.
- The public list is `ALL /api/auth/*`, `GET /health`, `GET /openapi`, `GET /openapi/json` and the CORS preflight.
- `crossOriginPolicy` (`@tc96/auth-api`) guards every route in `app.ts`: CORS for `WEB_URL` and `ADMIN_URL` only, 403 `FORBIDDEN_ORIGIN` to a foreign mutation; no `Origin` passes. Never per route, never by `NODE_ENV`.
- `users` is identity across tenants: `/users` routes ask `user:<action>` and reach only the members of the active organization. An outsider answers 404, never 403; a session with no organization answers 403.
- `DELETE /users/:id` removes the membership, never the user, and refuses the last owner and the caller (409). `PATCH /users/:id` changes only the name: a body with `email` answers 422, because the row is shared by every organization of the user. Only the person changes their email, through Better Auth's verified `changeEmail`.
- On subdomains, `AUTH_COOKIE_DOMAIN` (the parent domain) shares the session cookie with the admin, and `ADMIN_URL` puts the admin in `allowedOriginsFrom` (`src/auth-options.ts`).

## Commands
```sh
bun run dev:api                         # from the root, :3001
bun test                                # in apps/api, PGlite
bun test ./test/route-inventory.test.ts # one file
bun run build:api
docker compose up -d jaeger             # traces at http://localhost:16686
```
Spans export when `OTEL_EXPORTER_OTLP_ENDPOINT` is set; every log line carries `traceId`/`spanId` and responses carry `x-trace-id`.

## Read before changing
- [README.md](README.md): routes, statuses, auth and mail setup.
- [docs/architecture/overview.md](../../docs/architecture/overview.md#71-api): where a new module or file goes.
- [packages/auth/AGENTS.md](../../packages/auth/AGENTS.md): the roles, the instance and the auth tables.
- [docs/guidelines/testing.md](../../docs/guidelines/testing.md#4-apps): what the api tests prove.
