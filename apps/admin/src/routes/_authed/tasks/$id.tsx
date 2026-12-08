import { createFileRoute } from '@tanstack/react-router'
import { parseTaskId, TaskErrorPage, TaskRoutePage, tasksQueries } from '../../../features/tasks'

export const Route = createFileRoute('/_authed/tasks/$id')({
  loader: async ({ context, params }) => {
    const id = parseTaskId(params.id)
    if (id !== null) await context.queryClient.query(tasksQueries.detail(id))
  },
  component: TaskRoutePage,
  errorComponent: () => <TaskErrorPage failure="failed" />,
})
