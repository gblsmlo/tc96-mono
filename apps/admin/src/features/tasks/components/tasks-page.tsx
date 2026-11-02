import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { TaskResponse } from '@tc96/tasks/contract'
import { Button } from '@tc96/ui/button'
import { Suspense, useState } from 'react'
import { taskQueries } from '../api/task-queries'
import { useTasksApi } from '../api/tasks-api'
import { STATUS_OPTIONS } from '../config/vocabulary'
import { formatInstant } from '../lib/format'
import type { TasksSearch } from '../route/search'
import { CheckboxRow, SelectRow } from './form-controls'
import { NewTaskForm } from './new-task-form'
import { TaskBadges } from './task-badges'

type TasksPageProps = {
  /** The workspace's slug, only to build the links to a task. */
  slug: string
  /** The URL's search params: the filter, the archived toggle and the page live there. */
  search: TasksSearch
  onSearchChange: (search: TasksSearch) => void
  /** A task was created: the screen opens it. */
  onOpenTask: (task: TaskResponse) => void
}

/**
 * `/$slug/tasks`: the tasks the viewer reads. Archived tasks stay out until "Mostrar arquivadas" is on; no row has a
 * delete action (AC-27). Overdue tasks carry the "Atrasada" mark (AC-28).
 */
export function TasksPage({ slug, search, onSearchChange, onOpenTask }: TasksPageProps) {
  const api = useTasksApi()
  const { data } = useSuspenseQuery(taskQueries.list(search, api))
  const [creating, setCreating] = useState(false)
  const { limit, offset } = search
  const showArchived = search.archived === 'all'

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 py-4">
      <header className="flex items-center justify-between gap-2">
        <h1 className="font-semibold text-xl">Tarefas</h1>
        {creating ? null : <Button onClick={() => setCreating(true)}>Nova tarefa</Button>}
      </header>

      {creating ? (
        <section aria-label="Criar tarefa" className="rounded-lg border p-4">
          <Suspense fallback={<p className="text-muted-foreground text-sm">Carregando…</p>}>
            <NewTaskForm
              onCancel={() => setCreating(false)}
              onCreated={(task) => {
                setCreating(false)
                onOpenTask(task)
              }}
            />
          </Suspense>
        </section>
      ) : null}

      <div className="flex flex-wrap items-end gap-4">
        <SelectRow
          label="Filtrar por status"
          onChange={(event) =>
            onSearchChange({
              ...search,
              offset: 0,
              status: STATUS_OPTIONS.find((option) => option.value === event.target.value)?.value,
            })
          }
          options={STATUS_OPTIONS}
          placeholder="Todos"
          value={search.status ?? ''}
        />
        <CheckboxRow
          checked={showArchived}
          label="Mostrar arquivadas"
          onChange={(event) =>
            onSearchChange({ ...search, offset: 0, archived: event.target.checked ? 'all' : 'exclude' })
          }
        />
      </div>

      {data.items.length === 0 ? (
        <p className="text-muted-foreground text-sm">Nenhuma tarefa por aqui.</p>
      ) : (
        <ul className="flex flex-col divide-y rounded-lg border">
          {data.items.map((task) => (
            <li className="flex flex-col gap-1.5 p-3" key={task.id}>
              <Link
                className="font-medium text-sm hover:underline"
                params={{ slug, id: String(task.id) }}
                to="/$slug/tasks/$id"
              >
                {task.title}
              </Link>
              <TaskBadges task={task} />
              {task.dueAt ? <p className="text-muted-foreground text-xs">Prazo: {formatInstant(task.dueAt)}</p> : null}
            </li>
          ))}
        </ul>
      )}

      {data.total > limit ? (
        <nav aria-label="Páginas" className="flex items-center justify-between gap-2">
          <Button
            disabled={offset === 0}
            onClick={() => onSearchChange({ ...search, offset: Math.max(0, offset - limit) })}
            variant="outline"
          >
            Anterior
          </Button>
          <span className="text-muted-foreground text-sm">
            {offset + 1} a {Math.min(offset + limit, data.total)} de {data.total}
          </span>
          <Button
            disabled={offset + limit >= data.total}
            onClick={() => onSearchChange({ ...search, offset: offset + limit })}
            variant="outline"
          >
            Próxima
          </Button>
        </nav>
      ) : null}
    </div>
  )
}
