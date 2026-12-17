import { createFileRoute } from '@tanstack/react-router'
import { InvitationsErrorPage, InvitationsRoutePage, organizationQueries } from '../../../features/organization'

export const Route = createFileRoute('/_authed/invitations/')({
  loader: async ({ context }) => {
    await context.queryClient.query(organizationQueries.invitations())
  },
  component: InvitationsRoutePage,
  errorComponent: () => <InvitationsErrorPage failure="failed" />,
})
