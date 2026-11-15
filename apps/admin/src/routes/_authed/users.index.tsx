import { createFileRoute } from '@tanstack/react-router'
import { listUsersQuery } from '@tc96/users/contract'
import { listUsersFn, UsersList } from '../../features/users'

export const Route = createFileRoute('/_authed/users/')({
  validateSearch: listUsersQuery,
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => listUsersFn({ data: deps }),
  component: UsersPage,
  errorComponent: () => <p role="alert">Não foi possível listar os usuários. Confira a busca ou tente de novo.</p>,
})

function UsersPage() {
  const page = Route.useLoaderData()
  const { limit, offset } = Route.useSearch()
  return (
    <main>
      <h1>Usuários</h1>
      <UsersList page={page} limit={limit} offset={offset} />
    </main>
  )
}
