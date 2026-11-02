import { createFileRoute, notFound } from '@tanstack/react-router'
import { WorkspaceSettingsPage, workspaceQueryOptions } from '../../../../features/workspaces'

// The route composes and loads (REACT-ARCH-09): the loader warms the cache with the same `queryOptions` the page
// reads and returns nothing it fetched (ADR-0005 §2). The role comes from the `_app` guard's context.
export const Route = createFileRoute('/_app/$slug/settings/workspace')({
  loader: async ({ context }) => {
    const workspace = await context.queryClient.query({ ...workspaceQueryOptions(), staleTime: 'static' })
    if (workspace === null) throw notFound()
  },
  component: WorkspaceSettings,
})

function WorkspaceSettings() {
  const { role } = Route.useRouteContext()
  return <WorkspaceSettingsPage role={role} />
}
