---
title: TanStack Router
kind: guide
description: "What TanStack Router is, what it owns in a project, how it is set up, which version the rules target and where its API and its rules are. Read before adding TanStack Router to a project, choosing how routes are declared or deciding whether a value belongs in the URL; the rules themselves are in the skill tanstack-router."
version: 2.0.0
origin: tc96-claude
local-changes: []
aliases:
  - "@tanstack/react-router"
  - "@tanstack/router-plugin"
  - "@tanstack/virtual-file-routes"
docs: https://tanstack.com/router/latest/docs/framework/react/overview
mcp: none
---

# TanStack Router

## Contents

1. Definition
2. Responsibility
3. Version line
4. Setup
5. Where to look up the API
6. Where the rules are
7. Removed rules
8. Sources

## 1. Definition

TanStack Router is a type-safe router for React. A route is a node of a tree:
when the URL matches it, it adds a piece of the path, one level of the
rendered tree and a place where `beforeLoad`, `loader`, `validateSearch` and
the route context run before its children. Paths, params and search params
are checked at compile time against the generated route tree.

## 2. Responsibility

What TanStack Router owns in a project:

- The route tree: which URL renders which components, and in which layouts.
- Navigation: `<Link>`, `navigate()`, `redirect()`, preloading, blocking.
- Search params as typed, validated application state: filter, tab, sort,
  page, anything that must survive a refresh or be shared by link.
- When a route's data loads (`loader`, `beforeLoad`), its pending, error and
  not-found screens, and the route context (`queryClient`, auth).
- Route-level code splitting.

What TanStack Router does not own:

- The cache of remote data, its freshness and its invalidation: TanStack
  Query, when the project uses it; the `loader` only warms that cache.
- The schema a search param is validated with: the schema library
  ([Schema First](../../foundations/schema-first.md)).
- Authorization: a route guard improves the screen; the server still refuses
  ([Data Flow](../../foundations/data-flow.md)).
- Ephemeral UI state (an open menu, a field draft): `useState`.

## 3. Version line

The rules are written for TanStack Router v1 (`@tanstack/react-router`,
docs checked on 2026-08-14).

- The Vite plugin is `tanstackRouter` from `@tanstack/router-plugin/vite`;
  `TanStackRouterVite` is the older name.
- File-based routing is the recommended way to declare routes; code-based
  routing is discouraged for most apps, and virtual file routes keep the
  generated types when the file convention does not fit.
- A splat route reads `params._splat`; the `*` key is the v1 legacy spelling.
- Zod 4, Valibot, ArkType and Effect/Schema implement Standard Schema and go
  to `validateSearch` directly; Zod 3 goes through `zodValidator` from
  `@tanstack/zod-adapter`.
- `loader` also takes an object form, `{ handler, staleReloadMode }`.

## 4. Setup

- `bun add @tanstack/react-router` and `bun add -d @tanstack/router-plugin`.
- The plugin runs before the React plugin (`TSR-FILE-03`), and generates
  `src/routeTree.gen.ts`, which nobody edits (`TSR-FILE-05`):

  ```ts
  // vite.config.ts
  import { tanstackRouter } from '@tanstack/router-plugin/vite'
  import react from '@vitejs/plugin-react'
  import { defineConfig } from 'vite'

  export default defineConfig({
    plugins: [tanstackRouter({ target: 'react', autoCodeSplitting: true }), react()],
  })
  ```

- The root route declares the context the router is created with
  (`TSR-CTX-02`); with TanStack Query the client goes in it and preload
  freshness is left to Query (`TSR-LOAD-14`):

  ```tsx
  // src/routes/__root.tsx
  export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
    component: () => <Outlet />,
  })

  // src/router.tsx
  export const router = createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
  })

  declare module '@tanstack/react-router' {
    interface Register {
      router: typeof router
    }
  }
  ```

- `tsconfig.json` has `"strict": true`: the route types are the reason to use
  this router.

## 5. Where to look up the API

- The official docs:
  [overview](https://tanstack.com/router/latest/docs/framework/react/overview),
  [routing concepts](https://tanstack.com/router/latest/docs/framework/react/routing/routing-concepts),
  [file-based routing](https://tanstack.com/router/latest/docs/framework/react/routing/file-based-routing),
  [navigation](https://tanstack.com/router/latest/docs/framework/react/guide/navigation),
  [search params](https://tanstack.com/router/latest/docs/framework/react/guide/search-params),
  [data loading](https://tanstack.com/router/latest/docs/framework/react/guide/data-loading),
  [router context](https://tanstack.com/router/latest/docs/framework/react/guide/router-context).
- When the docs and the installed package disagree, the package's `.d.ts`
  files decide.

TanStack Router has no MCP server of its own configured in this plugin
(`mcp: none`).

## 6. Where the rules are

- `TSR-ROUTE-*`, `TSR-FILE-*`, `TSR-TREE-*`, `TSR-MATCH-*`, `TSR-VIRTUAL-*`,
  `TSR-NAV-*`, `TSR-SEARCH-*`, `TSR-LOAD-*`, `TSR-CTX-*`, `TSR-SPLIT-*`: the
  skill `tanstack-router`, which writes and fixes routes, navigation, search
  params, loaders, the route context and code splitting.
- Review and debugging of existing Router or Query code: the skill
  `tanstack-review`, which cites these IDs.

## 7. Removed rules

Removed in 2.0.0: their mistakes fail loudly (a type error, a generator
error), the docs teach them, or another rule covers them.

- `TSR-ROUTE-02` `__root.tsx` at the root of `routesDirectory`: the generator
  requires it.
- `TSR-ROUTE-03` `createRootRouteWithContext` for a typed context: an alias of
  `TSR-CTX-02`.
- `TSR-ROUTE-05` `from` on `useParams` outside the route file: folded into
  `TSR-LOAD-07`.
- `TSR-ROUTE-06` Handle `undefined` from `{-$param}`: the type is
  `string | undefined`, and strict mode refuses the misuse.
- `TSR-ROUTE-07` Escape literal characters with `[x]`: the docs teach it, and
  the wrong path shows on the first visit.
- `TSR-ROUTE-08` `params._splat`, not `*`: the docs teach it.
- `TSR-ROUTE-11` The `_` prefix and suffix are different features: a
  description, not a rule.
- `TSR-FILE-01` Named export `Route`: the generator requires it.
- `TSR-TREE-05` `getParentRoute` on `createRoute`: the types require it.
- `TSR-TREE-06` The root from `createRootRoute`: the docs teach it.
- `TSR-TREE-08` A code-based pathless layout uses `id`: the docs teach it.
- `TSR-MATCH-01` Declaration order is not precedence: folded into
  `TSR-MATCH-02`.
- `TSR-VIRTUAL-02` `route` without a file has children: the docs teach it.
- `TSR-VIRTUAL-05` `__virtual.ts` exports default: the generator reads only
  the default.
- `TSR-NAV-06` `exact` on the home link: the always-active link shows at
  once.
- `TSR-NAV-08` `defaultPreloadStaleTime: 0` with Query: an alias of
  `TSR-LOAD-14`.
- `TSR-NAV-12` A client redirect is not access control: an alias of
  `TSR-CTX-07`.
- `TSR-NAV-16` `ignoreBlocker` after saving: folded into `TSR-NAV-15`.
- `TSR-SEARCH-06` Zod 3 through `zodValidator`, Standard Schema directly: the
  docs teach it (§ 3).
- `TSR-SEARCH-09` A search value is never copied into `useState`: an alias of
  `REACT-PAT-01` and `REACT-PAT-03`.
- `TSR-SEARCH-13` `stripSearchParams` with only optional keys: the types
  require it.
- `TSR-SEARCH-17` A fallback for a stored destination: folded into
  `TSR-SEARCH-16`.
- `TSR-LOAD-01` Route data from the `loader`, not an Effect: an alias of
  `REACT-EFFECT-06`.
- `TSR-CTX-01` No hooks in `beforeLoad` or `loader`: React throws.
- `TSR-SPLIT-03` `createLazyFileRoute` in a `.lazy.tsx`: the docs teach it.
- `TSR-SPLIT-04` The same path in both files: the generator writes it.
- `TSR-SPLIT-05` Delete an empty critical file: tidiness, not a trap.

## 8. Sources

- [TanStack Router docs](https://tanstack.com/router/latest/docs/framework/react/overview)
- [Data loading](https://tanstack.com/router/latest/docs/framework/react/guide/data-loading)
- [Search params](https://tanstack.com/router/latest/docs/framework/react/guide/search-params)
