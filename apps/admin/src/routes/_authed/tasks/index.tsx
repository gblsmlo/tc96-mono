import { createFileRoute } from '@tanstack/react-router'
import { TaskErrorPage, TasksRoutePage, tasksQueries, tasksSearch } from '../../../features/tasks'

export const Route = createFileRoute('/_authed/tasks/')({
  validateSearch: tasksSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    await context.queryClient.query(tasksQueries.list(deps))
  },
  component: TasksRoutePage,
  errorComponent: () => <TaskErrorPage failure="failed" />,
})
