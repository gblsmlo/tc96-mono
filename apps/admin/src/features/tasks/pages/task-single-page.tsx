import { Link } from '@tanstack/react-router'
import type { Task } from '@tc96/tasks/contract'
import { FIRST_PAGE } from '../../../config/constants'
import { vocabulary } from '../../../config/vocabulary'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { type Forbidden, isForbidden } from '../../users'
import { TaskCompletedToggle } from '../components/task-completed-toggle'
import { TaskErrorPage } from './task-error-page'

/**
 * One task of the active organization (`/tasks/:id`): its title as the screen's title, whether it is done, and the box
 * that changes it. `null` (an unknown id, or a task of another organization) and a 403 are the error page.
 */
export function TaskSinglePage({ result }: { result: Task | Forbidden | null }) {
  if (result === null) return <TaskErrorPage failure="not-found" />
  if (isForbidden(result)) return <TaskErrorPage failure={result.reason} />
  return (
    <WorkspaceLayout title={result.title}>
      <div className="flex items-center gap-3" data-testid="task">
        <TaskCompletedToggle task={result} />
        <span>{result.completed ? vocabulary.tasks.completed : vocabulary.tasks.open}</span>
      </div>
      <Link search={FIRST_PAGE} to="/tasks">
        {vocabulary.tasks.back}
      </Link>
    </WorkspaceLayout>
  )
}
