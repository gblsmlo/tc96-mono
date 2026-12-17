import { createFileRoute } from '@tanstack/react-router'
import { MembersRoutePage, OrganizationErrorPage, organizationQueries } from '../../../features/organization'

export const Route = createFileRoute('/_authed/members/')({
  loader: async ({ context }) => {
    await context.queryClient.query(organizationQueries.members())
  },
  component: MembersRoutePage,
  errorComponent: () => <OrganizationErrorPage failure="failed" screen="members" />,
})
