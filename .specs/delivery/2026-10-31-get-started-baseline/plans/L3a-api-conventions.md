---
layer: L3a
delivery: 2026-10-31-get-started-baseline
owner: backend-developer
depends: [L2a, L2g]
status: Approved
---

**Goal.** Every later route plugs into one api that answers problem bodies, no-store, health and OpenAPI, trusts
exactly the web and admin origins, sets the cookie domain from env, and boots with or without storage.

**Skills.** `tc96-backend:elysia-build`, `tc96-backend:elysia-schema`, `tc96-backend:elysia-openapi`,
`tc96-core:http-contract`, `tc96-core:http-cache`, `tc96-backend:bun-test-build`

**Consumes.**
- `createAuth` options — `plans/L2a-auth-organization.md#provides`
- `createOptionalStorageClient`, `StorageClient` — `plans/L2g-storage-client.md#provides`
- composition root and app — `apps/api/src/index.ts:11-18`, `apps/api/src/app.ts:33-69`

### Provides

- Env (`apps/api/src/env.ts`, `.env.example`): `WEB_URL`, `ADMIN_URL` required URLs; `AUTH_COOKIE_DOMAIN` optional
  hostname (`''` = absent); `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_R2_ACCESS_KEY_ID`, `CLOUDFLARE_R2_SECRET_ACCESS_KEY`,
  `CLOUDFLARE_R2_BUCKET` optional.
- `ApiDeps { db: Database; auth: Auth; storage: StorageClient | null }` (L3f adds `adapters`); `createApiApp(deps, config)` with
  `ApiConfig { webOrigin }` kept apart from the dependencies (owner, 2026-10-31, after the L3a review);
  `export type App`.
- Every response: `Cache-Control: no-store`; errors as the problem body (vocabulary), `application/problem+json`;
  validation 422 with `errors[].path`, parse 400, unknown route 404, otherwise 500.
- `GET /health` → 200; OpenAPI document and UI served by the api.
- Test seam `apps/api/test`: `createCaller(deps)` →
  `(req: { method; path; body?; cookie?; origin? }) => Promise<{ status; headers; body }>`, and
  `signIn(caller, fixtureUser): Promise<string /* cookie */>`.

### Must hold

- CORS allows exactly `WEB_URL` with credentials; never `*` with credentials — ADR-0004 (api)
- `trustedOrigins` is exactly `[WEB_URL, ADMIN_URL]`; cookie domain only from `AUTH_COOKIE_DOMAIN` — ADR-0004 (api)
- The env schema refuses `BETTER_AUTH_TRUSTED_ORIGINS` at boot (Better Auth appends it to the list), and trims every
  `CLOUDFLARE_*` value before the storage client sees it — G3 of L2a and L2g (owner, 2026-10-31)
- The api boots with storage `null` when any `CLOUDFLARE_*` is missing — ADR-0003 Decision, AC-34
- Problem body shape as the vocabulary states, so the admin can parse it — ADR-0005 §6
- Infra gets its config from the composition root, never from env on import — AGENTS env rule

### Free to decide

Plugin order, OpenAPI path and tags, log fields, how env validation reports.

### Checks

- **I19** (—) with `AUTH_COOKIE_DOMAIN=example.com` sign-up's `Set-Cookie` carries `Domain=example.com`; with it empty, no `Domain` · `integration`
- **I20** (—) env: `AUTH_COOKIE_DOMAIN=''` parses as absent; `not a host` rejected; missing `WEB_URL` rejected · `unit`
- **I21** (—) sign-in with `Origin` `WEB_URL` or `ADMIN_URL` accepted; with `http://evil.test` refused · `integration`
- **I22** (—) preflight from `WEB_URL` answers its origin and `Allow-Credentials: true`; from `ADMIN_URL` or another origin, no `Access-Control-Allow-Origin` · `integration`
- **I23** (—) an invalid body answers 422 `application/problem+json` with `errors[].path`; an unknown route 404 problem; both carry `no-store` · `integration`
- **C75** (AC-34) with no `CLOUDFLARE_*` the app builds with storage `null` and `/health` answers 200 · `integration`
- **C77** (AC-04) sign-up with valid name, e-mail and password answers a session cookie; `/me` with it returns the user · `integration`

### Surface, size, done

- **Surface:** `apps/api/src/{index.ts,app.ts,env.ts,utils/problem,utils/auth}`, `apps/api/.env.example`, `apps/api/test`
- **Size:** about 280 lines; backend http family; G3 (auth, cookies, CORS)
- **Done when:** the checks above green, and G1, G2 and G3 pass on this layer's pull request
