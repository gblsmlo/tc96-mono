import { createFileRoute } from '@tanstack/react-router'
import { TagsSettingsPage, tagsQueryOptions } from '../../../../features/tags'

// The loader warms the cache with the same `queryOptions` the page reads (ADR-0005 §2).
export const Route = createFileRoute('/_app/$slug/settings/tags')({
  loader: async ({ context }) => {
    await context.queryClient.query({ ...tagsQueryOptions(), staleTime: 'static' })
  },
  component: TagsSettings,
})

function TagsSettings() {
  const { role } = Route.useRouteContext()
  return <TagsSettingsPage role={role} />
}
