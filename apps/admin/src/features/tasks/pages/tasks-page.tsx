import type { TaskPage } from '@tc96/tasks/contract'
import { vocabulary } from '../../../config/vocabulary'
import { WorkspaceLayout, WorkspaceProvider } from '../../../layouts/workspace-layout'
import { type Forbidden, isForbidden } from '../../users'
import { TaskCreateForm } from '../components/task-create-form'
import { TasksList } from '../components/tasks-list'
import { TaskErrorPage } from './task-error-page'
import { TasksEmptyPage } from './tasks-empty-page'

type TasksPageProps = {
  result: TaskPage | Forbidden
  limit: number
  offset: number
}

/**
 * The tasks of the active organization (`/tasks`): the form to create one and the list, a page at a time. The route's
 * answer decides the screen: a 403 is the error page, an organization with no task is the empty page, and anything else
 * is the list, inside the workspace layout. The states share one workspace store, so the notice the empty page posts
 * when the first task is created is still shown once the route reloads and the list takes its place.
 */
export function TasksPage(props: TasksPageProps) {
  return (
    <WorkspaceProvider>
      <TasksScreen {...props} />
    </WorkspaceProvider>
  )
}

/** The screen of the state the route's answer is in. */
function TasksScreen({ result, limit, offset }: TasksPageProps) {
  if (isForbidden(result)) return <TaskErrorPage failure={result.reason} />
  if (result.total === 0) return <TasksEmptyPage />
  return (
    <WorkspaceLayout description={vocabulary.tasks.description} title={vocabulary.tasks.title}>
      <TaskCreateForm />
      <TasksList limit={limit} offset={offset} page={result} />
    </WorkspaceLayout>
  )
}
