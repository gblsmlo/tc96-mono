import { Link } from '@tanstack/react-router'
import type { TaskResponse } from '@tc96/tasks/contract'
import { STATUS_OPTIONS } from '../config/vocabulary'
import { formatInstant } from '../lib/format'
import { TaskBadges } from './task-badges'

/**
 * The page's tasks as columns by status, in the contract's order. A column is a labelled list, so a screen reader
 * hears the status first; the columns stack on a phone and sit side by side from `md` up (TW-VAR-01).
 */
export function TaskBoard({ slug, tasks }: { slug: string; tasks: TaskResponse[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      {STATUS_OPTIONS.map((status) => {
        const column = tasks.filter((task) => task.status === status.value)
        return (
          <section aria-label={status.label} className="flex flex-col gap-2 rounded-lg border p-3" key={status.value}>
            <h2 className="font-medium text-sm">
              {status.label} <span className="text-muted-foreground">({column.length})</span>
            </h2>
            <ul className="flex flex-col gap-2">
              {column.map((task) => (
                <li className="flex flex-col gap-1.5 rounded-md border bg-card p-2" key={task.id}>
                  <Link
                    className="font-medium text-sm hover:underline"
                    params={{ slug, id: String(task.id) }}
                    to="/$slug/tasks/$id"
                  >
                    {task.title}
                  </Link>
                  <TaskBadges task={task} />
                  {task.dueAt ? (
                    <p className="text-muted-foreground text-xs">Prazo: {formatInstant(task.dueAt)}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
