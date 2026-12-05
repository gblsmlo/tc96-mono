import { createFileRoute } from '@tanstack/react-router'
import { listTasksQuery } from '@tc96/tasks/contract'
import { listTasksFn, TaskErrorPage, TasksPage } from '../../../features/tasks'

export const Route = createFileRoute('/_authed/tasks/')({
  validateSearch: listTasksQuery,
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => listTasksFn({ data: deps }),
  component: TasksRoute,
  errorComponent: () => <TaskErrorPage failure="failed" />,
})

function TasksRoute() {
  const { limit, offset } = Route.useSearch()
  return <TasksPage limit={limit} offset={offset} result={Route.useLoaderData()} />
}
