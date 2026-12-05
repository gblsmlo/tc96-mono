import { createFileRoute } from '@tanstack/react-router'
import { getUserFn, UserErrorPage, UserSinglePage } from '../../../features/users'

export const Route = createFileRoute('/_authed/users/$id')({
  loader: ({ params }) => {
    const id = Number(params.id)
    return Number.isSafeInteger(id) && id > 0 ? getUserFn({ data: { id } }) : null
  },
  component: UserRoute,
  errorComponent: () => <UserErrorPage failure="failed" />,
})

function UserRoute() {
  return <UserSinglePage result={Route.useLoaderData()} />
}
