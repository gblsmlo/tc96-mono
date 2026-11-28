import { useState } from 'react'
import { vocabulary } from '../../../config/vocabulary'
import { WorkspaceLayout, WorkspaceProvider } from '../../../layouts/workspace-layout'
import { TaskCreateForm } from '../components/task-create-form'
import { TasksList } from '../components/tasks-list'
import { useTasks } from '../hooks/use-tasks'
import { TaskErrorPage } from './task-error-page'
import { TasksEmptyPage } from './tasks-empty-page'

/**
 * The tasks of the active organization (`/tasks`): the form to create one and the list, a page at a time. The answer
 * decides the screen: a failed request is the error page, an organization with no task is the empty page, and anything
 * else is the list, inside the workspace layout. The states share one workspace store, so the notice the empty page
 * posts when the first task is created is still shown once the list takes its place.
 */
export function TasksPage() {
  return (
    <WorkspaceProvider>
      <TasksScreen />
    </WorkspaceProvider>
  )
}

/** The screen of the state the tasks request is in. */
function TasksScreen() {
  const [offset, setOffset] = useState(0)
  const { view, reload } = useTasks(offset)

  if (view.status === 'failed') return <TaskErrorPage failure={view.failure} onRetry={reload} />
  if (view.status === 'ready' && view.page.total === 0) return <TasksEmptyPage onCreated={reload} />

  return (
    <WorkspaceLayout description={vocabulary.tasks.description} title={vocabulary.tasks.title}>
      <TaskCreateForm onCreated={reload} />
      {view.status === 'loading' ? (
        <p className="text-muted-foreground text-sm" role="status">
          {vocabulary.tasks.loading}
        </p>
      ) : (
        <TasksList offset={offset} onChanged={reload} onOffset={setOffset} page={view.page} />
      )}
    </WorkspaceLayout>
  )
}
