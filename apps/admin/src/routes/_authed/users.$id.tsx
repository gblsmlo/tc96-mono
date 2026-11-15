import { createFileRoute, notFound } from '@tanstack/react-router'
import { getUserFn, UserEditForm } from '../../features/users'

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
  return <UserEditForm user={Route.useLoaderData()} />
}
