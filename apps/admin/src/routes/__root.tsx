import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, HeadContent, Scripts } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { RouteError, RouteNotFound } from '../features/core'
import { INTERFACE_PREFERENCES_INIT_SCRIPT, InterfacePreferencesBridge } from '../features/preferences'
import '../styles/globals.css'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'tc96' },
    ],
    // Before hydration, so the stored theme never flashes (AC-44).
    scripts: [{ children: INTERFACE_PREFERENCES_INIT_SCRIPT }],
  }),
  shellComponent: RootDocument,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
})

function RootDocument({ children }: { children: ReactNode }) {
  return (
    // The init script sets class and data attributes on <html> before React hydrates.
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <InterfacePreferencesBridge />
        {children}
        <Scripts />
      </body>
    </html>
  )
}
