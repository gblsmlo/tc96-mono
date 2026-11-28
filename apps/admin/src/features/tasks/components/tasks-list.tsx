import { Link, useRouter } from '@tanstack/react-router'
import type { Task, TaskPage } from '@tc96/tasks/contract'
import { Checkbox } from '@tc96/ui/checkbox'
import { useState } from 'react'
import { isForbidden } from '../../users'
import { updateTaskFn } from '../api/update-task'

type TasksListProps = { page: TaskPage; limit: number; offset: number }

/** The pt-BR message of an expected refusal of `updateTaskFn`, or `undefined` when it saved the task. */
function refusalMessage(result: Awaited<ReturnType<typeof updateTaskFn>>): string | undefined {
  if (result === 'not-found') return 'Esta task não pertence mais à sua organização.'
  if (isForbidden(result)) return 'Você não tem permissão para alterar tasks desta organização.'
  return undefined
}

/**
 * One page of tasks, each with a checkbox that marks it done or not, and links to the previous and next page. It
 * receives the page and renders it: where the data comes from is the route's business (REACT-ARCH-09). A change
 * reloads the route's data, so the list always shows what the api holds.
 */
export function TasksList({ page, limit, offset }: TasksListProps) {
  const router = useRouter()
  const [failure, setFailure] = useState<string>()

  const toggle = async (task: Task, completed: boolean) => {
    setFailure(undefined)
    try {
      const refusal = refusalMessage(await updateTaskFn({ data: { id: task.id, patch: { completed } } }))
      if (refusal) setFailure(refusal)
      await router.invalidate()
    } catch {
      setFailure('Não foi possível salvar a task. Tente de novo.')
    }
  }

  return (
    <section>
      {failure && <p role="alert">{failure}</p>}
      <p data-testid="tasks-total">{page.total} tasks</p>
      <ul data-testid="tasks">
        {page.items.map((task) => (
          <li key={task.id}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Checkbox checked={task.completed} onCheckedChange={(checked) => void toggle(task, checked)} />
              <span style={{ textDecoration: task.completed ? 'line-through' : undefined }}>{task.title}</span>
            </label>
          </li>
        ))}
      </ul>
      <nav style={{ display: 'flex', gap: 8 }}>
        {offset > 0 && (
          <Link to="/tasks" search={{ limit, offset: Math.max(0, offset - limit) }}>
            Anterior
          </Link>
        )}
        {page.hasMore && (
          <Link to="/tasks" search={{ limit, offset: offset + limit }}>
            Próxima
          </Link>
        )}
      </nav>
    </section>
  )
}
