import { createFileRoute, notFound, useRouter } from '@tanstack/react-router'
import { getUserFn, isForbidden, NoPermission, UserEditForm } from '../../features/users'

export const Route = createFileRoute('/_authed/users/$id')({
  loader: async ({ params }) => {
    const user = await getUserFn({ data: { id: Number(params.id) } })
    if (!user) throw notFound()
    return user
  },
  component: UserPage,
  notFoundComponent: () => <p data-testid="not-found">Usuário não encontrado.</p>,
  errorComponent: () => <p role="alert">Não foi possível carregar o usuário.</p>,
})

function UserPage() {
  const user = Route.useLoaderData()
  const router = useRouter()
  // A 403 of the api (no active organization, or a role without `user:read`) is a state, not an error. A 404 also
  // covers a user who is not a member of the active organization.
  if (isForbidden(user)) return <NoPermission reason={user.reason} onCheckAgain={() => void router.invalidate()} />
  return <UserEditForm user={user} />
}
