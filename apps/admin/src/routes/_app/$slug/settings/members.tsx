import { createFileRoute } from '@tanstack/react-router'
import { MembersSettingsPage, membersQueryOptions } from '../../../../features/workspaces'

// The loader warms the cache with the same `queryOptions` the page reads (ADR-0005 §2).
export const Route = createFileRoute('/_app/$slug/settings/members')({
  loader: async ({ context }) => {
    await context.queryClient.query({ ...membersQueryOptions(), staleTime: 'static' })
  },
  component: MembersSettings,
})

function MembersSettings() {
  const { role } = Route.useRouteContext()
  return <MembersSettingsPage role={role} />
}
