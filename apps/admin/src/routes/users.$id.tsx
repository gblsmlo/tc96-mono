import { createFileRoute, notFound } from '@tanstack/react-router'
import { getUserFn, UserDetail } from '../features/users'

export const Route = createFileRoute('/users/$id')({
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
  return <UserDetail user={Route.useLoaderData()} />
}
