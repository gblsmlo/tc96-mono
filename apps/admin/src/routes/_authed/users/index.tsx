import { createFileRoute } from '@tanstack/react-router'
import { UserErrorPage, UsersRoutePage, usersQueries, usersSearch } from '../../../features/users'

export const Route = createFileRoute('/_authed/users/')({
  validateSearch: usersSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    await context.queryClient.query(usersQueries.list(deps))
  },
  component: UsersRoutePage,
  errorComponent: () => <UserErrorPage failure="failed" />,
})
