import { createFileRoute } from '@tanstack/react-router'
import { InvitationsRoutePage, OrganizationErrorPage, organizationQueries } from '../../../features/auth'

export const Route = createFileRoute('/_authed/invitations/')({
  loader: async ({ context }) => {
    await context.queryClient.query(organizationQueries.invitations())
  },
  component: InvitationsRoutePage,
  errorComponent: () => <OrganizationErrorPage failure="failed" screen="invitations" />,
})
