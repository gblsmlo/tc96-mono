import { createFileRoute } from '@tanstack/react-router'
import { WorkspacesErrorPage, WorkspacesRoutePage, workspacesQueries } from '../../../features/auth'

export const Route = createFileRoute('/_authed/workspaces/')({
  loader: async ({ context }) => {
    await context.queryClient.query(workspacesQueries.list())
  },
  component: WorkspacesRoutePage,
  errorComponent: () => <WorkspacesErrorPage failure="failed" />,
})
