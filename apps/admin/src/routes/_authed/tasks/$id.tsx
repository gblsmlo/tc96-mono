import { createFileRoute } from '@tanstack/react-router'
import { getTaskFn, TaskErrorPage, TaskSinglePage } from '../../../features/tasks'

export const Route = createFileRoute('/_authed/tasks/$id')({
  loader: ({ params }) => {
    const id = Number(params.id)
    return Number.isSafeInteger(id) && id > 0 ? getTaskFn({ data: { id } }) : null
  },
  component: TaskRoute,
  errorComponent: () => <TaskErrorPage failure="failed" />,
})

function TaskRoute() {
  return <TaskSinglePage result={Route.useLoaderData()} />
}
