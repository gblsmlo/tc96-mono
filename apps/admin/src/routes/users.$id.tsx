import { createFileRoute, notFound } from '@tanstack/react-router'
import { userIdParams } from '@tc96/users/contract/query'
import { getUserFn, UserDetail } from '../features/users'

export const Route = createFileRoute('/users/$id')({
  // An id that is not a user id (`/users/abc`) is a page that does not exist, not a failure.
  loader: async ({ params }) => {
    const parsed = userIdParams.safeParse(params)
    if (!parsed.success) throw notFound()
    const user = await getUserFn({ data: parsed.data })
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
