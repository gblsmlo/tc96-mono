import { createFileRoute } from '@tanstack/react-router'
import { loadTasksList, TasksPage, tasksSearchSchema } from '../../../../features/tasks'

// The filter, the archived toggle and the page belong to the URL (REACT-PAT-10). The loader warms the cache with the
// component's own `queryOptions`; the screen reads it with `useSuspenseQuery`.
export const Route = createFileRoute('/_app/$slug/tasks/')({
  validateSearch: tasksSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => loadTasksList(context.queryClient, deps),
  component: Tasks,
})

function Tasks() {
  const { slug } = Route.useParams()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <TasksPage
      onOpenTask={(task) => navigate({ to: '/$slug/tasks/$id', params: { slug, id: String(task.id) } })}
      onSearchChange={(next) => navigate({ search: next })}
      search={search}
      slug={slug}
    />
  )
}
