import { ROUTES } from '../../../config/constants'
import { vocabulary } from '../../../config/vocabulary'
import { useHydrated } from '../../../hooks/use-hydrated'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { TaskCompletedToggle } from '../components/task-completed-toggle'
import { taskIdOf, useTask } from '../hooks/use-task'
import { TaskErrorPage } from './task-error-page'

/**
 * One task of the active organization (`/tasks/detail?id=7`): its title, whether it is done, and the box that changes
 * it. The site is static, so the id comes from the query string, read once the island has hydrated. A failed request,
 * or an id that is not a task of the organization, is the error page.
 */
export function TaskSinglePage() {
  const hydrated = useHydrated()
  const { view, reload, replace } = useTask(hydrated ? taskIdOf(window.location.search) : undefined)

  if (view.status === 'failed') return <TaskErrorPage failure={view.failure} onRetry={reload} />

  return (
    <WorkspaceLayout title={view.status === 'ready' ? view.task.title : vocabulary.tasks.title}>
      {view.status === 'loading' ? (
        <p className="text-muted-foreground text-sm" role="status">
          {vocabulary.tasks.loading}
        </p>
      ) : (
        <div className="flex items-center gap-3" data-testid="task">
          <TaskCompletedToggle onSaved={replace} task={view.task} />
          <span>{view.task.completed ? vocabulary.tasks.completed : vocabulary.tasks.open}</span>
        </div>
      )}
      <a href={ROUTES.tasks}>{vocabulary.tasks.back}</a>
    </WorkspaceLayout>
  )
}
