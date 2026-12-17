import { createFileRoute } from '@tanstack/react-router'
import { PlatformErrorPage, PlatformRoutePage, platformQueries } from '../../../features/platform'

export const Route = createFileRoute('/_authed/platform/')({
  loader: async ({ context }) => {
    await context.queryClient.query(platformQueries.users())
  },
  component: PlatformRoutePage,
  errorComponent: () => <PlatformErrorPage failure="failed" />,
})
