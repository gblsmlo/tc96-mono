import { createFileRoute, useRouter } from '@tanstack/react-router'
import { listTasksQuery } from '@tc96/tasks/contract'
import { isForbidden } from '../../features/users'
import { listTasksFn, TaskCreateForm, TasksList, TasksUnavailable } from '../../features/tasks'

export const Route = createFileRoute('/_authed/tasks/')({
  validateSearch: listTasksQuery,
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => listTasksFn({ data: deps }),
  component: TasksPage,
  errorComponent: () => <p role="alert">Não foi possível listar as tasks. Confira a busca ou tente de novo.</p>,
})

function TasksPage() {
  const page = Route.useLoaderData()
  const { limit, offset } = Route.useSearch()
  const router = useRouter()
  // A 403 of the api (no active organization) is a state, not an error.
  if (isForbidden(page)) return <TasksUnavailable reason={page.reason} onCheckAgain={() => void router.invalidate()} />
  return (
    <main>
      <h1>Tasks</h1>
      <TaskCreateForm />
      <TasksList page={page} limit={limit} offset={offset} />
    </main>
  )
}
