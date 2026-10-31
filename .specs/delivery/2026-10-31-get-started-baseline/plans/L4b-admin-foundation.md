---
layer: L4b
delivery: 2026-10-31-get-started-baseline
owner: frontend-developer
depends: [L3b, L1b]
status: Approved
---

**Goal.** Every admin feature reads through TanStack Query over server functions, behind guards that send each user to
login, onboarding, no-access or their workspace, with one problem-to-pt-BR mapping and the three page-state surfaces.

**Skills.** `tc96-frontend:tanstack-router`, `tc96-frontend:tanstack-query`, `tc96-backend:elysia-eden`,
`tc96-frontend:react-structure`, `tc96-backend:bun-test-build`

**Consumes.**
- `type App`, problem body — `plans/L3a-api-conventions.md#provides`
- `GET /workspaces/current`, `WorkspaceAccess` — `plans/L3b-workspace-routes.md#provides`
- `StateSurface`, `StateGuard` — `plans/L1b-design-system.md#provides`; L4b composes the error-with-retry, not-found
  and permission screens on them (owner, 2026-10-31)

### Provides

- Router context `{ queryClient: QueryClient }` from `getRouter()`; after `_app`, `{ user, workspace, role }`.
- `features/core/api`: `createApiClient(cookie)` (server-only); `toProblem(error): Problem`;
  `shouldRetry(failureCount: number, error: unknown): boolean`; `problemMessage(problem, messages): string` (pt-BR).
- Guards: `loginUrl(webUrl, path): string`; `_app` → no user: `${WEB_URL}/login?redirect=<path>`; `first_access`:
  `/onboarding`; `archived` or `unresolved`: `/no-access`; `ready`: context. `$slug` echo: mismatch → `notFound()`.
- `/api/auth/$` → `proxyAuthRequest(request, { apiUrl, fetch }): Promise<Response>`; `logoutFn` → `${WEB_URL}/login`.
- Root and route defaults: `errorComponent` (error surface, retry), `notFoundComponent` (one neutral line, link back
  to the list), permission surface for 403; pt-BR copy.

### Must hold

- One `QueryClient` per `getRouter()`; loaders warm the cache; components read with `useSuspenseQuery`; no
  `useLoaderData` for domain data; barrels export no data server function — ADR-0005 §1, §2, §5
- Default `staleTime` 30 000 ms on that client — owner, 2026-10-31 (closes ADR-0005 open question 3)
- Queries retry only 5xx and network errors — ADR-0005 §6
- No slug in any server-function input or query key — ADR-0001 §6, ADR-0005 §3
- 401 → login; 403 → permission surface; 404 → not-found; 5xx → error surface; the api's `title` never shown — ADR-0005 §6
- No table in the browser bundle — ADR-0005 invariants, `apps/admin/test/build.test.ts:19-26`
- No slug, `organizationId` or `organization_id` in any query key or server-function input; logout clears the
  browser's `QueryClient` — ADR-0005 §3
- Forms and POST server-function validators take write schemas from `@tc96/<name>/contract/query`; helpers that decide
  what the UI offers come from there too, while the api's answer stays the authority — ADR-0006 Decision

### Free to decide

`ensureQueryData` or `query({ staleTime: 'static' })` by installed types; where `toProblem` lives until a third
feature; how Q12 is answered (thrown problem or problem as data), proved by I35.

### Checks

- **C117** (AC-01) `requireUser` without user throws a redirect to `${WEB_URL}/login?redirect=%2Ftasks%3Fq%3Da` for `/tasks?q=a`, and `redirect=%2F` for `/` · `unit`
- **C118** (AC-05) `logoutFn` ends the session and targets `${WEB_URL}/login` · `unit`
- **C119** (AC-06) `_app` with `first_access` redirects to `/onboarding` · `unit`
- **C120** (AC-11, AC-12) `_app` with `archived` or `unresolved` redirects to `/no-access`; no workspace loader runs · `unit`
- **C121** (AC-13) `$slug` with `params.slug` ≠ the session workspace's slug throws `notFound()`; equal → passes · `unit`
- **C122** (AC-46) a route whose query fails with 500 shows the error surface; retry refetches and renders data · `component`
- **C123** (AC-47) a read answering 404 renders the not-found surface with one neutral pt-BR line and a link to its list · `component`
- **C124** (AC-48) a 403 problem renders the permission surface · `component`
- **I29** (—) `proxyAuthRequest` forwards method, path, body and cookie to `API_URL` and relays `Set-Cookie` · `unit`
- **I30** (—) two `getRouter()` calls hold different `QueryClient`s; default `staleTime` is 30 000 · `unit`
- **I31** (—) `shouldRetry` false for 400, 404, 422, 499; true for 500, 503 and a network error · `unit`
- **I32** (—) `toProblem` on 404, 409, 422 with `errors[].path`, 500 yields the `Problem` and a pt-BR message, never the api's `title` · `unit`
- **I33** (—) no file under `src/routes` uses `useLoaderData` or calls a data server function; no non-auth barrel exports a name ending in `Fn` · `static`
- **I34** (—) the build test finds no table marker in `.output/public` · `static`
- **I35** (—) one write server function answering 422 reaches the browser side with `status` and `errors` intact · `integration`
- **I51** (—) no key factory output and no server-function input validator of any feature has a `slug`, `organizationId` or `organization_id` key · `unit`
- **I52** (—) after `logoutFn` succeeds in the browser, the router's `QueryClient` holds no query · `component`

### Surface, size, done

- **Surface:** `apps/admin/src/{router.tsx,routes/__root.tsx,routes/_app.tsx,routes/_app/$slug.tsx,routes/api,features/{core,auth}}`, `apps/admin/test`; widened by
  the owner on 2026-10-31: delete the template's `routes/index.tsx`, `routes/users.index.tsx`, `routes/users.$id.tsx` and the
  `features/users` they alone use (workspace members live in L4d's settings; the root goes to `/$slug` through `_app`); and,
  after its gap: the root `vite.config.ts` (the admin may value-import `@tc96/{patterns,ui,utils,elements,helpers}` and
  `@tc96/env`), `apps/admin/tsconfig.json` (`noUncheckedIndexedAccess` and `strictFunctionTypes` off, as in
  `packages/patterns`, since tsc compiles the generated source) and `apps/admin/src/routes/_app/index.tsx`
- **Size:** about 300 lines; frontend family; G3 (session guard, auth proxy, cookies)
- **Done when:** the checks above green, and G1, G2 and G3 pass on this layer's pull request
