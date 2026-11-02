import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { buttonVariants } from '@tc96/ui/button'
import { type ReactNode, useState } from 'react'
import { PermissionSurface } from '../../core'
import { taskQueries } from '../api/task-queries'
import { useTasksApi } from '../api/tasks-api'
import { taskCapabilities } from '../lib/capabilities'
import { EditTaskForm } from './edit-task-form'
import { TaskArchiveControl } from './task-archive-control'
import { TaskBadges } from './task-badges'
import { TaskChecklist } from './task-checklist'
import { TaskNotFound } from './task-not-found'
import { TaskSummary } from './task-summary'

type TaskPageProps = {
  /** The workspace's slug, only to build the link back to the list. */
  slug: string
  id: number
  /** The signed-in user: decides which controls the task offers (AC-25, AC-26, AC-29). */
  viewerId: number
  /** The record-group slot: the groups of a record (documents, activity, links, tags) render here, under the checklist. */
  recordGroups?: ReactNode
}

/**
 * `/$slug/tasks/$id`: one task. The creator and the assignee edit its fields and checklist; only the creator changes
 * the visibility and the assignee, or archives it; anyone else who may read it sees it without edit controls. The
 * api's 403 to any change replaces the page with the permission surface.
 */
export function TaskPage({ slug, id, viewerId, recordGroups }: TaskPageProps) {
  const api = useTasksApi()
  const { data: task } = useSuspenseQuery(taskQueries.detail(id, api))
  const { data: members } = useSuspenseQuery(taskQueries.members(api))
  // Set by a write's 403 (an event), never derived: the page stays on the permission surface until the user leaves.
  const [forbidden, setForbidden] = useState(false)

  if (forbidden) return <PermissionSurface />
  if (!task) return <TaskNotFound />

  const { canEdit, isCreator } = taskCapabilities(task, viewerId)
  const onForbidden = () => setForbidden(true)

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 py-4">
      <header className="flex flex-col gap-3">
        <Link className={buttonVariants({ variant: 'ghost', size: 'sm' })} params={{ slug }} to="/$slug/tasks">
          Voltar para as tarefas
        </Link>
        <h1 className="font-semibold text-xl">{task.title}</h1>
        <TaskBadges task={task} />
      </header>

      {canEdit ? (
        <EditTaskForm isCreator={isCreator} onForbidden={onForbidden} task={task} />
      ) : (
        <TaskSummary members={members} task={task} />
      )}

      {canEdit ? <TaskArchiveControl isCreator={isCreator} onForbidden={onForbidden} task={task} /> : null}

      <TaskChecklist canEdit={canEdit} onForbidden={onForbidden} taskId={task.id} />

      <div data-slot="record-groups">{recordGroups}</div>
    </div>
  )
}
