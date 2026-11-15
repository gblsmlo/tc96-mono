import { createFileRoute, useRouter } from '@tanstack/react-router'
import { listUsersQuery } from '@tc96/users/contract'
import { isForbidden, listUsersFn, NoPermission, UsersList } from '../../features/users'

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
  const router = useRouter()
  // A 403 of the api (no active organization, or a role without `user:list`) is a state, not an error.
  if (isForbidden(page)) return <NoPermission reason={page.reason} onCheckAgain={() => void router.invalidate()} />
  return (
    <main>
      <h1>Usuários</h1>
      <UsersList page={page} limit={limit} offset={offset} />
    </main>
  )
}
