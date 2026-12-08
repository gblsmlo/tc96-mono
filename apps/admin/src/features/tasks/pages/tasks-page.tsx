import { PlusIcon } from '@phosphor-icons/react'
import type { TaskPage } from '@tc96/tasks/contract'
import { Button } from '@tc96/ui/button'
import { useState } from 'react'
import { WorkspaceLayout } from '../../../layouts/workspace-layout'
import { type Forbidden, isForbidden } from '../../core'
import { TaskCreateDialog } from '../components/task-create-dialog'
import { TasksList } from '../components/tasks-list'
import type { TasksSearch } from '../route/search'
import { tasksVocabulary } from '../vocabulary'
import { TaskErrorPage } from './task-error-page'

type TasksPageProps = {
  result: TaskPage | Forbidden
  search: TasksSearch
}

/**
 * The tasks of the active organization (`/tasks`), laid out as the tc96 templates lay out a collection page: a
 * `PageMain` whose header holds the title and the "Nova task" button, which opens `TaskCreateDialog`, and whose content
 * is the `Tasks` block, a page at a time. A 403 is the error page; an organization with no task sees the block's own
 * empty state.
 */
export function TasksPage({ result, search }: TasksPageProps) {
  const [creating, setCreating] = useState(false)
  if (isForbidden(result)) return <TaskErrorPage failure={result.reason} />
  return (
    <WorkspaceLayout
      actions={
        <Button onClick={() => setCreating(true)} size="sm">
          <PlusIcon aria-hidden="true" />
          {tasksVocabulary.create.label}
        </Button>
      }
      description={tasksVocabulary.description}
      title={tasksVocabulary.title}
    >
      <TasksList limit={search.limit} offset={search.offset} page={result} />
      <TaskCreateDialog onOpenChange={setCreating} open={creating} />
    </WorkspaceLayout>
  )
}
