# 0005. The admin reads through TanStack Query warmed by route loaders, and writes through server-function mutations, all over a server-only Eden client

- **Status:** Accepted (owner, 2026-10-31)
- **Date:** 2026-10-31
- **Origin:** `.specs/triage/2026-10-31-lemind-baseline.md`, rows S7 and S8
- **Supersedes:** none

## Context

The owner decided the admin keeps TanStack Start, its route loaders and its server functions, and adds TanStack Query. The fork lemind-mono reads with route loaders only: server functions call the api through a server-only Eden client `createApiClient(cookie)` (`lemind-mono/apps/admin/src/features/core/api/api-client.ts:11-12`, `features/tasks/api/list-tasks.ts:8-15`), with no `useQuery` anywhere, and it value-imports core contracts that pull `@lemind/database/schemas` into the browser bundle (`features/tasks/api/list-tasks.ts:3` → `packages/core/tasks/src/contract.ts:1`); its build test checks only the server entry. The template reads the domain only through the api over Eden, imports `@tc96/<name>/contract` with `import type` only and `@tc96/<name>/contract/query` at runtime, and `apps/admin/test/build.test.ts:19-26` fails when a table marker reaches `.output/public`. The api answers every error as an RFC 9457 problem body `{ type, title, status, detail?, errors? }` (`apps/api/src/utils/problem/index.ts`), in English, and the admin's copy is pt-BR. Porting the fork's admin (S8) needs one rule for where the cache lives, who owns its keys, how writes refresh it and how a problem body becomes pt-BR copy, and a rule for which folders a feature has.

## Decision

We will keep the server function as the admin's only door to the api and put TanStack Query in front of it: each feature exports `queryOptions` whose `queryFn` calls its server function, route loaders warm the cache with them, components read the same options with `useSuspenseQuery`, and writes are `useMutation` hooks over POST server functions that invalidate the feature's own keys.

The parts of the decision:

1. **Where the QueryClient lives.** `getRouter()` in `apps/admin/src/router.tsx` creates the `QueryClient`, so the server gets one per request and the browser one per session (`TSQ-SSR-04`, `TSQ-BASE-01`). It reaches loaders through router context (`createRootRouteWithContext<{ queryClient: QueryClient }>()`) and is dehydrated into the HTML and hydrated in the browser through TanStack's router–query SSR integration (`setupRouterSsrQueryIntegration`, package `@tanstack/react-router-ssr-query`) `(proposed)`. No module-level `QueryClient`. The default `staleTime` is 30_000 ms (30 seconds, the owner's answer), set in the `QueryClient`'s `defaultOptions.queries`, which keeps it above zero (`TSQ-SSR-05`), so the hydrated data is not refetched on mount; `defaultPreloadStaleTime: 0` stays on the router, so the router never caches what Query caches (`TSR-LOAD-14`).
2. **Loaders.** A loader returns nothing it fetched itself: it calls `context.queryClient.ensureQueryData(<feature>QueryOptions(deps))` — or `queryClient.query({ ...options, staleTime: 'static' })` where the installed types mark `ensureQueryData` deprecated — with `loaderDeps` returning only the search keys the options read (`TSR-LOAD-03`, `TSR-LOAD-15`, `TSR-LOAD-16`). The component reads the same `queryOptions` with `useSuspenseQuery`, never `Route.useLoaderData()` for domain data (`TSQ-BASE-09`). A 404 that the route turns into its not-found screen stays the read's `null` (`TSQ-BASE-04`); the loader checks it and throws `notFound()`. `beforeLoad` keeps guards and context only, never screen data (`TSR-LOAD-05`); session and access checks (S8's `_app` guard) stay plain server functions there.
3. **Query-key ownership.** Each feature owns one key factory in `features/<name>/api/<name>-keys.ts`, rooted at the feature's name (`['users']`, `['users', 'list', query]`, `['users', 'detail', id]`). Only that file builds keys under that root; every input the server function receives is in the key (`TSQ-BASE-03`). Admin server functions never take a slug: the api reads the workspace from the session (ADR-0001 §5), and the `$slug` segment is only an echo checked in `beforeLoad` (ADR-0001 §6). So no query key carries a slug or a workspace id. Another feature that must refresh this one's data imports the factory through the owning feature's barrel (`REACT-ARCH-05`), never writes the array by hand.
4. **Writes.** A write is a `createServerFn({ method: 'POST' })` in the feature's `api/`, wrapped by a mutation hook in the same folder (`use-update-user.ts`). The hook's `onSuccess` returns the `invalidateQueries` Promise for the narrowest keys the write changes (`TSQ-MUT-02`); cache work lives in `useMutation`, toast and navigation in the `mutate` call (`TSQ-MUT-03`). No `router.invalidate()` for domain data: the loaders read through the cache, so invalidating the keys is enough.
5. **Server functions stay private.** Every server function validates its own input (it is a public endpoint) and calls `createApiClient()`; the Eden client and `API_URL` stay server-only. The feature barrel exports `queryOptions`, key factories, mutation hooks and components — not the data server functions — so routes and components can only reach the api through the cache. Guard server functions are the exception and are exported by the auth/access features.
6. **Problem bodies to pt-BR copy.** One `toProblem(error)` helper turns Eden's `{ status, value }` into a `Problem` parsed with the api's problem shape; read server functions return `null` on 404 and throw the problem otherwise, write server functions throw it. The UI never renders the api's `title` or `detail`: it maps `status` (and `errors[].path` for 422) to pt-BR text kept in the feature's `config/messages.ts`. The mapping: 401 → login redirect in the guard; 403 → no-access screen; 404 → `notFound()`; 409 and 422 → field errors through React Hook Form's `setError` on `errors[].path`, or a form-level message; 5xx and network → the route's `errorComponent`. Queries retry only 5xx and network failures, never 4xx. The helper and the Eden client stay in `features/users/api/` until a third feature calls the api, then move to `features/core/api/` (`REACT-ARCH-08`), where the fork already has them.
7. **Feature anatomy.** We adopt the fork's folders, each born with its first file (Feature-Based Architecture § 3), mapped to the note's anatomy:

   | Fork folder | Feature-Based Architecture § 3 | Holds |
   | --- | --- | --- |
   | `api/` | `api/` | server functions, key factory, `queryOptions`, mutation hooks |
   | `components/` | `components/` | domain UI with explicit props |
   | `pages/` | `components/` (the screen a route renders whole) | the feature's journey a route mounts (`REACT-ARCH-09`: the route composes and loads, the journey belongs to the feature) |
   | `hooks/` | `hooks/` | interaction logic that is not remote data |
   | `forms/` | `types/` for form schemas, `utils/` for form mappers | React Hook Form schemas and value mappers |
   | `config/` | no equivalent | pt-BR copy, labels and constants |
   | `route/` | `types/` for the route's search schema | `validateSearch` schemas and search mappers |
   | `index.ts` | `index.ts` | the public API: re-exports only (`REACT-ARCH-02`, `REACT-ARCH-03`), types with `export type` (`REACT-ARCH-11`) |

   The barrel is the only boundary; the subfolders are private and carry no import rule of their own. No `stores/` until client state shared across screens exists.

Forms and POST server functions take their write schemas from `@tc96/<name>/contract/query` (ADR-0006).

**Axis that decided it:** state ownership — remote data is server cache owned by TanStack Query, keyed per feature, while the boundary (server-only Eden, table-free browser bundle) stays as the template has it.

## Alternatives

| Alternative | Why it was discarded |
| --- | --- |
| Loaders and server functions only, as the fork does (`useLoaderData`, `router.invalidate()` after a write) | The owner chose TanStack Query: without it there is no cache shared between routes, a write reruns every active loader instead of the keys it changed, and mutation state is hand-rolled per form. |
| `useQuery` calling Eden from the browser | Puts the api's address and the session cookie handling in the browser and needs CORS on the api; breaks the rule that the Eden client is server-only. |
| `useQuery` without a loader (fetch on mount) | First-render data must come from the loader (`TSR-LOAD-01`); fetching on mount loses SSR and adds a waterfall. |
| A module-level `QueryClient` | Shares one cache between requests on the server, leaking one user's data into another's render (`TSQ-SSR-04`). |
| Value-importing a core package's full contract, as the fork does | Carries the table into `.output/public`; the build test fails on it. |
| Keeping the plain § 3 anatomy and renaming the fork's folders | Every ported feature and route would be rewritten for names alone; the boundary is the barrel, not the folder names. |

## Consequences

- **Gains:** one cache read by loaders and components, so navigation between routes that share data does not refetch; writes refresh by key; every write gets pending and error state from `useMutation`; the api stays the only reader of the database and the browser bundle stays table-free; problem bodies reach the UI as one typed shape mapped to pt-BR in one place per feature.
- **Costs:** two new dependencies (`@tanstack/react-query`, the SSR integration) and a dehydrated cache in every HTML response; every feature writes a key factory, `queryOptions` and a hook per write, where the fork wrote one server function; every ported fork route is rewritten from `useLoaderData` to `ensureQueryData` + `useSuspenseQuery` `(proposed)`; the 30-second `staleTime` and the 4xx/5xx retry policy must be kept; errors cross the server-function serialization, which this decision depends on (see Open questions); keys carry neither the workspace nor the user, so the browser's `QueryClient` must be cleared on logout, or the next account signed in on that tab reads the previous one's cache until it is stale `(proposed)`; the three folders with no § 3 equivalent must be recorded in the source note or they drift `(proposed)`. Test cost: the invariants below are static and unit checks plus one component check per mutation hook and the existing build test; none needs an E2E.
- **Verifiable invariants:**
  - No table in the browser bundle — `apps/admin/test/build.test.ts` (build check under `bun test`), unchanged.
  - The admin value-imports only `@tc96/<name>/contract/query` and never `@tc96/database` or a core root — static, the `no-restricted-imports` block for `apps/admin/**` in `vite.config.ts`, run by `bun run lint`.
  - One `QueryClient` per `getRouter()` call — unit: two calls return routers whose `context.queryClient` differ, and the default `staleTime` is exactly 30_000.
  - Every key starts at its feature root and holds every server-function input — unit per feature: `usersListQueryOptions(query).queryKey` deep-equals `['users', 'list', query]`.
  - Routes read domain data from the cache, not the loader — static test over `src/routes/**`: no `useLoaderData` and no call to a data server function; loaders call `ensureQueryData` (or `query`).
  - No key and no server-function input carries a slug — unit per feature: no key factory's output and no server function's input validator has a `slug`, `organizationId` or `organization_id` key (with ADR-0001's contract test on the api side).
  - Feature barrels export no data server function — unit: the exported names of each non-auth feature barrel include none ending in `Fn`.
  - A mutation invalidates its feature's keys — component (`renderHook` with a real `QueryClient`): after a successful `mutate`, the cached query under `['users']` is marked invalid.
  - Problem bodies map to pt-BR copy by status — unit on `toProblem` and the feature's messages: 404, 409, 422 (with `errors[].path`) and 500 bodies each yield the expected `Problem` and a pt-BR message, and none returns the api's `title`.
  - Queries never retry a 4xx — unit on the retry function: `false` for 400–499, `true` for 5xx and network errors.

## Open questions

- [GAP: does a thrown problem keep its `status` and `errors` across the server-function serialization to the browser? If not, write server functions return the problem as data instead of throwing it — decides: frontend-developer, with an integration test of one write server function]
- [GAP: `ensureQueryData` or `queryClient.query({ staleTime: 'static' })` depends on the `@tanstack/react-query` version installed — decides: frontend-developer, by the installed types]
- [GAP: `forms/`, `config/`, `pages/` and `route/` are not in Feature-Based Architecture § 3; the note must record them before they are enforced — decides: owner of the Feature-Based Architecture note]
