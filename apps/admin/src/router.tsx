import { createRouter } from '@tanstack/react-router'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'
import { createQueryClient, RouteError, RouteNotFound } from './features/core'
import { routeTree } from './routeTree.gen'

/**
 * One router and one `QueryClient` per call: the server builds both per request, the browser once per session
 * (ADR-0005 §1). The client reaches the loaders through the router context, and the SSR integration dehydrates
 * its cache into the HTML and hydrates it in the browser. The router never caches what Query caches, hence
 * `defaultPreloadStaleTime: 0`.
 */
export function getRouter() {
  const queryClient = createQueryClient()
  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    defaultErrorComponent: RouteError,
    defaultNotFoundComponent: RouteNotFound,
  })
  setupRouterSsrQueryIntegration({ router, queryClient })
  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
