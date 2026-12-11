# @tc96/api

Elysia HTTP api: validates, calls the domain packages and answers in Problem Details. Serves Better Auth on `/api/auth/*`.

## Rules
- A new route declares `{ auth: true }` or `{ permission: { resource, action } }`. `test/route-inventory.test.ts` fails until it does, or until the route joins the public list with a reason.
- `src/index.ts` is the only place that opens the connection: `createDb(env.DATABASE_URL)` from `@tc96/database`. The api knows no table and no migration.
- A feature under `src/features/<capability>/` never imports `@tc96/database` and never builds a store: `src/app.ts` does.
- A handler validates with the feature's `model.ts`, calls a use case and translates each refusal into a status. Other features read this one only through its `index.ts`.
- Every error leaves as Problem Details.
- Auth comes from `authPlugin(auth)` of `@tc96/auth-api`, used in `app.ts` and in every module with a protected route.
- The build bundles its dependencies into `dist/index.js`; the image holds only `dist/`. `test/build.test.ts` runs the build script.
- A user outside the active organization answers 404, never 403; `PATCH /users/:id` takes only the name and answers 422 to a body with `email`.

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
- [docs/ARCHITECTURE.md](../../docs/ARCHITECTURE.md#71-api): where a new module or file goes.
- [docs/AUTH.md](../../docs/AUTH.md#2-sessão-e-permissão-na-rota): session and permission on a route.
- [docs/TESTING.md](../../docs/TESTING.md#4-apps): what the api tests prove.
