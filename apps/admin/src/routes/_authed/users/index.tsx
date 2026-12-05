import { createFileRoute } from '@tanstack/react-router'
import { listUsersQuery } from '@tc96/users/contract'
import { listUsersFn, UserErrorPage, UsersPage } from '../../../features/users'

export const Route = createFileRoute('/_authed/users/')({
  validateSearch: listUsersQuery,
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => listUsersFn({ data: deps }),
  component: UsersRoute,
  errorComponent: () => <UserErrorPage failure="failed" />,
})

function UsersRoute() {
  const { limit, offset } = Route.useSearch()
  return <UsersPage limit={limit} offset={offset} result={Route.useLoaderData()} />
}
