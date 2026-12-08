import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { Task, TaskPage } from '@tc96/tasks/contract'
import { Tasks, type TasksColumnId, type TasksGroupBy, type TasksMode, type TasksTask } from '@tc96/ui/blocks/tasks'
import { useMemo, useState } from 'react'
import { useWorkspace } from '../../../layouts/workspace-layout'
import { isForbidden } from '../../core'
import { tasksMutations } from '../lib/tasks-mutations'
import { tasksVocabulary } from '../vocabulary'
import { TaskPreview } from './task-preview'

type TasksListProps = { page: TaskPage; limit: number; offset: number }

const modes = ['list', 'kanban'] as const
const columns: readonly TasksColumnId[] = ['title', 'status', 'updated']
const groupBys = ['status'] as const

/**
 * A task has no other state than done or open, so the block's statuses fold into two: `done` is a completed task and
 * every other status an open one. A card moved to "Em andamento" or "Cancelado" is saved as open.
 */
const toBlockTask = (task: Task): TasksTask => ({
  assigneeIds: [],
  creatorId: null,
  dueAt: null,
  id: String(task.id),
  kindId: null,
  priority: null,
  status: task.completed ? 'done' : 'todo',
  tagIds: [],
  title: task.title,
  updatedAt: new Date(task.updatedAt).toISOString(),
})

/**
 * One page of tasks in the `Tasks` block of `@tc96/ui`, with its toolbar, a list or a kanban by status, and the pager.
 * A task has no priority, and the block's kanban falls back to priority columns without the status grouping, so the
 * kanban always groups by status; the list starts ungrouped, so an organization with no task sees the block's empty
 * state instead of four empty groups.
 * A task opens its quick view (`TaskPreview`), whose Expand leads to the task's own screen; selected tasks show the
 * block's action bar, whose Status marks them all done or open. It renders the page it receives; where the page comes
 * from is the route's business. A saved change posts a notice and invalidates the tasks reads, so the screen shows what
 * the api holds; a refusal shows its reason above the tasks.
 */
export function TasksList({ page, limit, offset }: TasksListProps) {
  const navigate = useNavigate()
  const update = useMutation(tasksMutations.update)
  const notify = useWorkspace((state) => state.notify)
  const [failure, setFailure] = useState<string>()
  const [previewedId, setPreviewedId] = useState<string | null>(null)
  const [mode, setMode] = useState<TasksMode>('list')
  const [groupBy, setGroupBy] = useState<TasksGroupBy | null>(null)
  const tasks = useMemo(() => page.items.map(toBlockTask), [page.items])
  const previewed = page.items.find((task) => String(task.id) === previewedId) ?? null

  const saveCompleted = async (taskIds: readonly string[], completed: boolean) => {
    setFailure(undefined)
    try {
      const results = await Promise.all(
        taskIds.map((id) => update.mutateAsync({ id: Number(id), patch: { completed } })),
      )
      if (results.includes('not-found')) setFailure(tasksVocabulary.notFound)
      else if (results.some(isForbidden)) setFailure(tasksVocabulary.forbidden)
      else notify(tasksVocabulary.toggled(completed, taskIds.length))
    } catch {
      setFailure(tasksVocabulary.saveFailed)
    }
  }

  return (
    <section className="space-y-4" data-testid="tasks">
      {failure ? <p role="alert">{failure}</p> : null}
      <Tasks
        groupBy={groupBy}
        groupBys={groupBys}
        labels={tasksVocabulary.block}
        mode={mode}
        modes={modes}
        onBulkStatusChange={(taskIds, status) => void saveCompleted(taskIds, status === 'done')}
        onGroupByChange={(next) => setGroupBy(next ?? (mode === 'kanban' ? 'status' : null))}
        onModeChange={(next) => {
          setMode(next)
          setGroupBy(next === 'kanban' ? 'status' : null)
        }}
        onOpen={setPreviewedId}
        onPageChange={(next) => void navigate({ to: '/tasks', search: { limit, offset: (next - 1) * limit } })}
        onStatusChange={(taskId, status) => void saveCompleted([taskId], status === 'done')}
        page={Math.floor(offset / limit) + 1}
        pageCount={Math.max(1, Math.ceil(page.total / limit))}
        pageSize={limit}
        tasks={tasks}
        total={page.total}
        visibleColumns={columns}
      />
      <TaskPreview
        onCompletedChange={(completed) => previewedId && void saveCompleted([previewedId], completed)}
        onExpand={() => previewedId && void navigate({ to: '/tasks/$id', params: { id: previewedId } })}
        onOpenChange={(open) => {
          if (!open) setPreviewedId(null)
        }}
        open={previewedId !== null}
        task={previewed}
      />
    </section>
  )
}
