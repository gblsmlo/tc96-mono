import { Link } from '@tanstack/react-router'
import type { TaskPage } from '@tc96/tasks/contract'
import { vocabulary } from '../../../config/vocabulary'
import { TaskCompletedToggle } from './task-completed-toggle'

type TasksListProps = { page: TaskPage; limit: number; offset: number }

/**
 * One page of tasks: each with its done box and a link to its own screen, and the links to the previous and the next
 * page. It renders the page it receives; where the page comes from is the route's business.
 */
export function TasksList({ page, limit, offset }: TasksListProps) {
  return (
    <section className="space-y-4">
      <p className="text-muted-foreground text-sm" data-testid="tasks-total">
        {vocabulary.tasks.total(page.total)}
      </p>
      <ul className="space-y-2" data-testid="tasks">
        {page.items.map((task) => (
          <li className="flex items-center gap-3" key={task.id}>
            <TaskCompletedToggle task={task} />
            <Link
              className={task.completed ? 'line-through' : undefined}
              params={{ id: String(task.id) }}
              to="/tasks/$id"
            >
              {task.title}
            </Link>
          </li>
        ))}
      </ul>
      <nav className="flex gap-3">
        {offset > 0 ? (
          <Link search={{ limit, offset: Math.max(0, offset - limit) }} to="/tasks">
            {vocabulary.tasks.previous}
          </Link>
        ) : null}
        {page.hasMore ? (
          <Link search={{ limit, offset: offset + limit }} to="/tasks">
            {vocabulary.tasks.next}
          </Link>
        ) : null}
      </nav>
    </section>
  )
}
