import { createFileRoute } from '@tanstack/react-router'
import { parseUserId, UserErrorPage, UserRoutePage, usersQueries } from '../../../features/users'

export const Route = createFileRoute('/_authed/users/$id')({
  loader: async ({ context, params }) => {
    const id = parseUserId(params.id)
    if (id !== null) await context.queryClient.query(usersQueries.detail(id))
  },
  component: UserRoutePage,
  errorComponent: () => <UserErrorPage failure="failed" />,
})
