import { useMutation } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import type { Task, TaskPage } from '@tc96/tasks/contract'
import { Tasks, type TasksTask } from '@tc96/ui/blocks/tasks'
import { type CollectionStateOf, initialCollectionState } from '@tc96/ui/patterns/collection/core'
import { useMemo, useState } from 'react'
import { usePage } from '../../../layouts/page-layout'
import { isForbidden } from '../../core'
import { tasksCollection } from '../lib/tasks-collection'
import { tasksMutations } from '../lib/tasks-mutations'
import { tasksVocabulary } from '../vocabulary'
import { TaskPreview } from './task-preview'

type TasksViewProps = { page: TaskPage; limit: number; offset: number }

type TasksState = CollectionStateOf<typeof tasksCollection>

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
 * One page of tasks in the `Tasks` block of `@tc96/ui`, cut by `tasksCollection`: a list or a kanban by status, the
 * selection's action bar and the pager. The URL holds the page and its size; the layout, grouping and selection stay
 * on the screen. A task opens its quick view (`TaskPreview`), whose Expand leads to the task's own screen; a status
 * change, a card moved to another column, and Concluir or Status on the selection save done or open. It renders the
 * page it receives; where the page comes from is the route's business. A saved change posts a notice and invalidates
 * the tasks reads, so the screen shows what the api holds; a refusal shows its reason above the tasks.
 */
export function TasksView({ page, limit, offset }: TasksViewProps) {
  const navigate = useNavigate()
  const update = useMutation(tasksMutations.update)
  const notify = usePage((state) => state.notify)
  const [failure, setFailure] = useState<string>()
  const [previewedId, setPreviewedId] = useState<string | null>(null)
  const [screen, setScreen] = useState<TasksState>(() => initialCollectionState(tasksCollection))
  const state = { ...screen, page: Math.floor(offset / limit) + 1, pageSize: limit } as TasksState
  const records = useMemo(() => page.items.map(toBlockTask), [page.items])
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

  const goTo = (nextPage: number, nextLimit: number) =>
    void navigate({ to: '/tasks', search: { limit: nextLimit, offset: (nextPage - 1) * nextLimit } })

  return (
    <section className="space-y-4" data-testid="tasks">
      {failure ? <p role="alert">{failure}</p> : null}
      <Tasks
        definition={tasksCollection}
        onAction={(action) => {
          if (action.type === 'open') setPreviewedId(action.id)
          else if (action.type === 'edit' && action.field === 'status')
            void saveCompleted([action.id], action.value === 'done')
          else if (action.type === 'move') void saveCompleted([action.id], action.to === 'done')
          else if (action.type === 'run' && action.action === 'complete') void saveCompleted(action.ids, true)
          else if (action.type === 'run' && action.action === 'status')
            void saveCompleted(action.ids, action.choice === 'done')
        }}
        onStateChange={(next, change) => {
          if (change.type === 'page') goTo(change.page, limit)
          else if (change.type === 'pageSize') goTo(1, change.pageSize)
          else setScreen(next)
        }}
        pageCount={Math.max(1, Math.ceil(page.total / limit))}
        records={records}
        state={state}
        total={page.total}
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
